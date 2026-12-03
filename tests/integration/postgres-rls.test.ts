import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import { setTestDatabaseOverride, withTenantContext, type AppDatabase } from "@/db";
import { seedSystemCatalogAndRbac } from "../../scripts/seed-system";
import { verifyPaymentTransaction } from "@/modules/billing/engine";
import {
  adjustVariantStock,
  applyLoyaltyTransaction,
  transitionStoreOrderStatus,
} from "@/modules/operations/engine";
import {
  runEncryptedDatabaseBackup,
  verifyBackupRestoreIntegrity,
} from "@/modules/monitoring/engine";
import { enqueueOutboxJob, processDueOutboxJobs } from "@/lib/outbox";

describe("Real PostgreSQL Integration: Migrations, RLS Tenant Isolation, Finance, Ops & Backups", () => {
  let pglite: PGlite;
  const createdBackupFiles: string[] = [];

  beforeAll(async () => {
    process.env.APP_ENCRYPTION_KEY =
      "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";
    process.env.BACKUP_ENCRYPTION_KEY = process.env.APP_ENCRYPTION_KEY;
    delete process.env.BACKUP_S3_ENDPOINT;

    pglite = new PGlite();
    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), "drizzle/0000_init_el_system_hub.sql"),
      "utf8"
    );
    const statements = migrationSql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      await pglite.exec(stmt);
    }

    const rlsSql = fs.readFileSync(path.resolve(process.cwd(), "src/db/rls.sql"), "utf8");
    await pglite.exec(rlsSql);

    const testDb = drizzle(pglite, { schema }) as unknown as AppDatabase;
    setTestDatabaseOverride(testDb);
  });

  afterAll(async () => {
    setTestDatabaseOverride(undefined);
    for (const rel of createdBackupFiles) {
      const abs = path.resolve(process.cwd(), rel);
      if (fs.existsSync(abs)) fs.unlinkSync(abs);
    }
    await pglite.close();
  });

  it("bootstraps system roles, permissions, 8 categories, and enforces strict RLS tenant isolation", async () => {
    const boot = await seedSystemCatalogAndRbac();
    expect(boot.rolesCount).toBe(5);
    expect(boot.permissionsCount).toBeGreaterThanOrEqual(18);

    const { tenantA, tenantB } = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [a] = await tx
        .insert(schema.clients)
        .values({
          code: "alpha-store",
          businessNameEn: "Alpha Electronics",
          businessNameAr: "ألفا للإلكترونيات",
          brandName: "Alpha",
          industry: "Electronics",
          ownerName: "Tariq",
          email: "alpha@example.com",
          phone: "+201000000001",
          status: "active",
        })
        .returning();

      const [b] = await tx
        .insert(schema.clients)
        .values({
          code: "beta-store",
          businessNameEn: "Beta Fashion",
          businessNameAr: "بيتا للأزياء",
          brandName: "Beta",
          industry: "Apparel",
          ownerName: "Salma",
          email: "beta@example.com",
          phone: "+201000000002",
          status: "active",
        })
        .returning();

      await tx.insert(schema.projects).values([
        {
          clientId: a.id,
          slug: "alpha-web",
          nameEn: "Alpha Storefront",
          nameAr: "متجر ألفا",
          descriptionEn: "Custom store",
          descriptionAr: "متجر مخصص",
        },
        {
          clientId: b.id,
          slug: "beta-web",
          nameEn: "Beta Storefront",
          nameAr: "متجر بيتا",
          descriptionEn: "Custom store",
          descriptionAr: "متجر مخصص",
        },
      ]);

      await tx.insert(schema.secretReferences).values({
        clientId: a.id,
        label: "db:alpha",
        provider: "neon",
        encryptedPayload: "v1:encrypted",
        maskedHint: "pg••••••1234",
      });

      return { tenantA: a, tenantB: b };
    });

    // Tenant A session using non-superuser el_app_runtime role -> sees ONLY Tenant A, zero secret_references
    const tenantAResult = await withTenantContext(
      { clientId: tenantA.id, enforceRuntimeRole: true },
      async (tx) => {
        const visibleProjects = await tx.select().from(schema.projects);
        const visibleClients = await tx.select().from(schema.clients);
        const visibleSecrets = await tx.select().from(schema.secretReferences);
        return { visibleProjects, visibleClients, visibleSecrets };
      }
    );

    expect(tenantAResult.visibleProjects).toHaveLength(1);
    expect(tenantAResult.visibleProjects[0].clientId).toBe(tenantA.id);
    expect(tenantAResult.visibleClients).toHaveLength(1);
    expect(tenantAResult.visibleClients[0].id).toBe(tenantA.id);
    expect(tenantAResult.visibleSecrets).toHaveLength(0);

    // Tenant B cannot see Tenant A's project
    const tenantBProjects = await withTenantContext(
      { clientId: tenantB.id, enforceRuntimeRole: true },
      (tx) => tx.select().from(schema.projects)
    );
    expect(tenantBProjects).toHaveLength(1);
    expect(tenantBProjects[0].slug).toBe("beta-web");
  });

  it("verifies payment verification, order FSM, atomic stock movements, loyalty, outbox & encrypted backups", async () => {
    const setup = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [client] = await tx
        .select()
        .from(schema.clients)
        .where(eq(schema.clients.code, "alpha-store"))
        .limit(1);

      const [adminUser] = await tx
        .insert(schema.users)
        .values({
          email: "ops-admin@elsystemhub.com",
          name: "Ops Admin",
          passwordHash: "placeholder",
          accountType: "admin",
        })
        .returning();

      const [invoice] = await tx
        .insert(schema.invoices)
        .values({
          clientId: client.id,
          invoiceNumber: "INV-TEST-001",
          currency: "EGP",
          subtotalMinor: 200_000,
          taxMinor: 0,
          totalMinor: 200_000,
          paidMinor: 0,
          status: "issued",
          dueAt: new Date(Date.now() + 86_400_000),
        })
        .returning();

      const [payment] = await tx
        .insert(schema.payments)
        .values({
          clientId: client.id,
          invoiceId: invoice.id,
          amountMinor: 200_000,
          currency: "EGP",
          method: "bank_transfer",
          status: "pending_verification",
          referenceCode: "CIB-99421",
        })
        .returning();

      const [customer] = await tx
        .insert(schema.storeCustomers)
        .values({
          clientId: client.id,
          name: "Hassan Adel",
          phone: "+201111111111",
          whatsappConsent: true,
        })
        .returning();

      const [product] = await tx
        .insert(schema.storeProducts)
        .values({
          clientId: client.id,
          skuPrefix: "USBC60",
          nameEn: "USB-C 60W Cable",
          nameAr: "كابل USB-C",
          connectorType: "USB-C",
          basePriceMinor: 45_000,
        })
        .returning();

      const [variant] = await tx
        .insert(schema.productVariants)
        .values({
          clientId: client.id,
          productId: product.id,
          sku: "USBC60-BLK",
          nameEn: "Black 1.5m",
          nameAr: "أسود ١.٥ متر",
          priceMinor: 45_000,
          stockQuantity: 6,
          lowStockThreshold: 5,
        })
        .returning();

      const [order] = await tx
        .insert(schema.storeOrders)
        .values({
          clientId: client.id,
          customerId: customer.id,
          orderNumber: "ORD-1001",
          status: "pending",
          totalMinor: 45_000,
        })
        .returning();

      return { client, adminUser, invoice, payment, customer, variant, order };
    });

    // 1. Payment verification updates invoice to paid
    const payRes = await verifyPaymentTransaction({
      paymentId: setup.payment.id,
      adminUserId: setup.adminUser.id,
      approve: true,
    });
    expect(payRes).toEqual({ paymentStatus: "verified", invoiceStatus: "paid" });

    // 2. Order transition + history + outbox queued
    const ordRes = await transitionStoreOrderStatus({
      clientId: setup.client.id,
      orderId: setup.order.id,
      toStatus: "confirmed",
      actorType: "admin",
      actorUserId: setup.adminUser.id,
    });
    expect(ordRes.toStatus).toBe("confirmed");

    // 3. Stock deduction triggers low stock alert & blocks overselling
    const stockRes = await adjustVariantStock({
      clientId: setup.client.id,
      variantId: setup.variant.id,
      quantityDelta: -2,
      movementType: "sale",
      referenceId: setup.order.orderNumber,
    });
    expect(stockRes.balanceAfter).toBe(4);
    expect(stockRes.lowStockTriggered).toBe(true);

    await expect(
      adjustVariantStock({
        clientId: setup.client.id,
        variantId: setup.variant.id,
        quantityDelta: -10,
        movementType: "sale",
      })
    ).rejects.toThrow("Insufficient stock");

    // 4. Loyalty earn + tier upgrade + block negative redemption
    const earnRes = await applyLoyaltyTransaction({
      clientId: setup.client.id,
      customerId: setup.customer.id,
      txType: "earn",
      pointsDelta: 2500,
      referenceId: setup.order.orderNumber,
    });
    expect(earnRes).toEqual({ balanceAfter: 2500, tier: "silver" });

    await expect(
      applyLoyaltyTransaction({
        clientId: setup.client.id,
        customerId: setup.customer.id,
        txType: "redeem",
        pointsDelta: 5000,
      })
    ).rejects.toThrow("Insufficient loyalty points");

    // 5. Outbox idempotency + execution
    const jobId1 = await enqueueOutboxJob({
      jobType: "test.echo",
      payload: { msg: "ok" },
      idempotencyKey: "idem-1",
    });
    const jobId2 = await enqueueOutboxJob({
      jobType: "test.echo",
      payload: { msg: "ok" },
      idempotencyKey: "idem-1",
    });
    expect(jobId1).toBe(jobId2);

    const outboxStats = await processDueOutboxJobs({
      "lead.new_notification": async () => {},
      "whatsapp.order_event": async () => {},
      "test.echo": async () => {},
    });
    expect(outboxStats.completed).toBeGreaterThanOrEqual(1);

    // 6. Encrypted backup + restore integrity verification
    const [centralDb] = await withTenantContext({ bypassRls: true }, (tx) =>
      tx
        .select()
        .from(schema.databaseResources)
        .where(eq(schema.databaseResources.identifier, "el-system-hub-core"))
        .limit(1)
    );
    const backup = await runEncryptedDatabaseBackup({
      databaseResourceId: centralDb.id,
      scheduleType: "daily",
      actorUserId: setup.adminUser.id,
    });
    createdBackupFiles.push(backup.objectKey);
    expect(backup.checksumSha256).toHaveLength(64);

    const verifyRestore = await verifyBackupRestoreIntegrity(backup.backupId);
    expect(verifyRestore.verified).toBe(true);
    expect(verifyRestore.recordCounts.clients).toBeGreaterThanOrEqual(2);

    // Confirm real SQL count works cleanly
    const countRes = await withTenantContext({ bypassRls: true }, (tx) =>
      tx.execute(sql`SELECT COUNT(*)::int AS cnt FROM audit_logs`)
    );
    expect(Number(countRes.rows[0].cnt)).toBeGreaterThan(0);
  });
});
