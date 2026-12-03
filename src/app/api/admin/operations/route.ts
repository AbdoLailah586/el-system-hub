import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import {
  loyaltyAccounts,
  loyaltyTransactions,
  productCompatibilities,
  productVariants,
  stockMovements,
  storeCustomers,
  storeOrders,
  storeProducts,
} from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import {
  adjustVariantStock,
  applyLoyaltyTransaction,
  transitionStoreOrderStatus,
} from "@/modules/operations/engine";

const opsActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_product"),
    clientId: z.string().uuid(),
    skuPrefix: z.string().min(2).max(40),
    nameEn: z.string().min(2).max(160),
    nameAr: z.string().min(2).max(160),
    deviceFamily: z.string().optional(),
    connectorType: z.string().optional(),
    basePriceMinor: z.number().int().min(0),
    variantSku: z.string().min(2).max(60),
    variantNameEn: z.string().min(1).max(120),
    variantNameAr: z.string().min(1).max(120),
    initialStock: z.number().int().min(0).default(0),
    lowStockThreshold: z.number().int().min(0).default(5),
  }),
  z.object({
    action: z.literal("add_compatibility"),
    clientId: z.string().uuid(),
    sourceProductId: z.string().uuid(),
    targetProductId: z.string().uuid(),
    requiredConnector: z.string().optional(),
    ruleType: z.enum(["compatible", "incompatible"]),
    reasonEn: z.string().optional(),
    reasonAr: z.string().optional(),
  }),
  z.object({
    action: z.literal("transition_order"),
    clientId: z.string().uuid(),
    orderId: z.string().uuid(),
    toStatus: z.enum([
      "pending",
      "confirmed",
      "preparing",
      "ready_for_shipping",
      "shipped",
      "delivered",
      "cancelled",
      "returned",
    ]),
    note: z.string().optional(),
  }),
  z.object({
    action: z.literal("adjust_stock"),
    clientId: z.string().uuid(),
    variantId: z.string().uuid(),
    quantityDelta: z.number().int().refine((n) => n !== 0),
    movementType: z.enum(["purchase", "sale", "adjustment", "return", "stocktake"]),
    note: z.string().optional(),
  }),
  z.object({
    action: z.literal("loyalty_tx"),
    clientId: z.string().uuid(),
    customerId: z.string().uuid(),
    txType: z.enum(["earn", "bonus", "redeem", "expire", "referral"]),
    pointsDelta: z.number().int().positive(),
    note: z.string().optional(),
  }),
]);

export async function GET(req: Request) {
  try {
    await requireAdmin("operations.read");
    const clientId = new URL(req.url).searchParams.get("clientId");

    const data = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [products, variants, compatRules, customers, orders, movements, loyaltyAccts, loyaltyTxs] =
        await Promise.all([
          clientId
            ? tx.select().from(storeProducts).where(eq(storeProducts.clientId, clientId))
            : tx.select().from(storeProducts).limit(100),
          clientId
            ? tx.select().from(productVariants).where(eq(productVariants.clientId, clientId))
            : tx.select().from(productVariants).limit(100),
          clientId
            ? tx
                .select()
                .from(productCompatibilities)
                .where(eq(productCompatibilities.clientId, clientId))
            : tx.select().from(productCompatibilities).limit(100),
          clientId
            ? tx.select().from(storeCustomers).where(eq(storeCustomers.clientId, clientId))
            : tx.select().from(storeCustomers).limit(100),
          clientId
            ? tx
                .select()
                .from(storeOrders)
                .where(eq(storeOrders.clientId, clientId))
                .orderBy(desc(storeOrders.createdAt))
            : tx.select().from(storeOrders).orderBy(desc(storeOrders.createdAt)).limit(100),
          clientId
            ? tx
                .select()
                .from(stockMovements)
                .where(eq(stockMovements.clientId, clientId))
                .orderBy(desc(stockMovements.createdAt))
            : tx.select().from(stockMovements).orderBy(desc(stockMovements.createdAt)).limit(100),
          clientId
            ? tx.select().from(loyaltyAccounts).where(eq(loyaltyAccounts.clientId, clientId))
            : tx.select().from(loyaltyAccounts).limit(100),
          clientId
            ? tx
                .select()
                .from(loyaltyTransactions)
                .where(eq(loyaltyTransactions.clientId, clientId))
                .orderBy(desc(loyaltyTransactions.createdAt))
            : tx
                .select()
                .from(loyaltyTransactions)
                .orderBy(desc(loyaltyTransactions.createdAt))
                .limit(100),
        ]);

      return {
        products,
        variants,
        compatRules,
        customers,
        orders,
        movements,
        loyaltyAccounts: loyaltyAccts,
        loyaltyTransactions: loyaltyTxs,
      };
    });

    return jsonOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("operations.write");
    const body = opsActionSchema.parse(await req.json());

    if (body.action === "create_product") {
      const created = await withTenantContext({ clientId: body.clientId }, async (tx) => {
        const [product] = await tx
          .insert(storeProducts)
          .values({
            clientId: body.clientId,
            skuPrefix: body.skuPrefix,
            nameEn: body.nameEn,
            nameAr: body.nameAr,
            deviceFamily: body.deviceFamily ?? null,
            connectorType: body.connectorType ?? null,
            basePriceMinor: body.basePriceMinor,
          })
          .returning();

        const [variant] = await tx
          .insert(productVariants)
          .values({
            clientId: body.clientId,
            productId: product.id,
            sku: body.variantSku,
            nameEn: body.variantNameEn,
            nameAr: body.variantNameAr,
            priceMinor: body.basePriceMinor,
            stockQuantity: body.initialStock,
            lowStockThreshold: body.lowStockThreshold,
          })
          .returning();

        return { product, variant };
      });
      return jsonOk(created, 201);
    }

    if (body.action === "add_compatibility") {
      const rule = await withTenantContext({ clientId: body.clientId }, async (tx) => {
        const [row] = await tx
          .insert(productCompatibilities)
          .values({
            clientId: body.clientId,
            sourceProductId: body.sourceProductId,
            targetProductId: body.targetProductId,
            requiredConnector: body.requiredConnector ?? null,
            ruleType: body.ruleType,
            reasonEn: body.reasonEn ?? null,
            reasonAr: body.reasonAr ?? null,
          })
          .returning();
        return row;
      });
      return jsonOk({ rule }, 201);
    }

    if (body.action === "transition_order") {
      const res = await transitionStoreOrderStatus({
        clientId: body.clientId,
        orderId: body.orderId,
        toStatus: body.toStatus,
        actorType: "admin",
        actorUserId: admin.userId,
        note: body.note,
      });
      return jsonOk(res);
    }

    if (body.action === "adjust_stock") {
      const res = await adjustVariantStock({
        clientId: body.clientId,
        variantId: body.variantId,
        quantityDelta: body.quantityDelta,
        movementType: body.movementType,
        note: body.note,
        actorUserId: admin.userId,
      });
      return jsonOk(res);
    }

    const res = await applyLoyaltyTransaction({
      clientId: body.clientId,
      customerId: body.customerId,
      txType: body.txType,
      pointsDelta: body.pointsDelta,
      note: body.note,
    });
    return jsonOk(res);
  } catch (err) {
    return handleApiError(err);
  }
}
