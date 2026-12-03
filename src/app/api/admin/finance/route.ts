import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { invoices, payments, refunds } from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";
import { verifyPaymentTransaction } from "@/modules/billing/engine";
import { currencySchema, recordPaymentSchema } from "@/lib/validation/schemas";

const financeActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("issue_invoice"),
    clientId: z.string().uuid(),
    subscriptionId: z.string().uuid().nullable().optional(),
    currency: currencySchema.default("EGP"),
    subtotalMinor: z.number().int().positive(),
    taxMinor: z.number().int().min(0).default(0),
    dueDays: z.number().int().min(1).max(120).default(14),
    notes: z.string().max(1000).optional(),
  }),
  z.object({
    action: z.literal("record_payment"),
    data: recordPaymentSchema,
  }),
  z.object({
    action: z.literal("verify_payment"),
    paymentId: z.string().uuid(),
    approve: z.boolean(),
    notes: z.string().max(1000).optional(),
  }),
  z.object({
    action: z.literal("record_refund"),
    clientId: z.string().uuid(),
    paymentId: z.string().uuid(),
    amountMinor: z.number().int().positive(),
    currency: currencySchema.default("EGP"),
    reason: z.string().min(3).max(500),
  }),
]);

export async function GET() {
  try {
    await requireAdmin("billing.read");
    const data = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [invRows, payRows, refRows] = await Promise.all([
        tx.select().from(invoices).orderBy(desc(invoices.issuedAt)),
        tx.select().from(payments).orderBy(desc(payments.createdAt)),
        tx.select().from(refunds).orderBy(desc(refunds.createdAt)),
      ]);
      return { invoices: invRows, payments: payRows, refunds: refRows };
    });
    return jsonOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("billing.write");
    const body = financeActionSchema.parse(await req.json());

    if (body.action === "issue_invoice") {
      const totalMinor = body.subtotalMinor + body.taxMinor;
      const invoiceNumber = `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
      const dueAt = new Date(Date.now() + body.dueDays * 86_400_000);

      const created = await withTenantContext({ bypassRls: true }, async (tx) => {
        const [inv] = await tx
          .insert(invoices)
          .values({
            clientId: body.clientId,
            subscriptionId: body.subscriptionId ?? null,
            invoiceNumber,
            currency: body.currency,
            subtotalMinor: body.subtotalMinor,
            taxMinor: body.taxMinor,
            totalMinor,
            paidMinor: 0,
            status: "issued",
            dueAt,
            notes: body.notes ?? null,
          })
          .returning();
        return inv;
      });

      await recordAuditLog({
        actorUserId: admin.userId,
        clientId: body.clientId,
        action: "invoice.issued",
        resourceType: "invoice",
        resourceId: created.id,
        metadata: { invoiceNumber, totalMinor },
      });

      return jsonOk({ invoice: created }, 201);
    }

    if (body.action === "record_payment") {
      const d = body.data;
      const created = await withTenantContext({ bypassRls: true }, async (tx) => {
        const [pay] = await tx
          .insert(payments)
          .values({
            clientId: d.clientId,
            invoiceId: d.invoiceId,
            amountMinor: d.amountMinor,
            currency: d.currency,
            method: d.method,
            status: "pending_verification",
            referenceCode: d.referenceCode ?? null,
            proofNotes: d.proofNotes ?? null,
          })
          .returning();
        return pay;
      });

      await recordAuditLog({
        actorUserId: admin.userId,
        clientId: d.clientId,
        action: "payment.recorded_pending",
        resourceType: "payment",
        resourceId: created.id,
        metadata: { method: d.method, amountMinor: d.amountMinor },
      });

      return jsonOk({ payment: created }, 201);
    }

    if (body.action === "verify_payment") {
      const res = await verifyPaymentTransaction({
        paymentId: body.paymentId,
        adminUserId: admin.userId,
        approve: body.approve,
        notes: body.notes,
      });
      return jsonOk(res);
    }

    // record_refund
    const createdRefund = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [ref] = await tx
        .insert(refunds)
        .values({
          clientId: body.clientId,
          paymentId: body.paymentId,
          amountMinor: body.amountMinor,
          currency: body.currency,
          reason: body.reason,
          status: "completed",
          processedByUserId: admin.userId,
        })
        .returning();

      await tx
        .update(payments)
        .set({ status: "refunded" })
        .where(eq(payments.id, body.paymentId));

      return ref;
    });

    await recordAuditLog({
      actorUserId: admin.userId,
      clientId: body.clientId,
      action: "refund.completed",
      resourceType: "refund",
      resourceId: createdRefund.id,
    });

    return jsonOk({ refund: createdRefund }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
