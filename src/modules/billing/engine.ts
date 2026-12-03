import { eq, sql } from "drizzle-orm";
import { withTenantContext } from "@/db";
import { invoices, payments } from "@/db/schema";
import { createNotification, recordAuditLog } from "@/lib/outbox";
import type { SupportedCurrency } from "@/lib/i18n/format";

export type BillingCycle = "monthly" | "annual" | "one_time" | "custom";

export function calculateSubscriptionTotalMinor(
  baseAmountMinor: number,
  addons: Array<{ priceMinor: number; quantity: number }>
): number {
  const addonSum = addons.reduce((acc, item) => acc + item.priceMinor * item.quantity, 0);
  return Math.max(0, baseAmountMinor + addonSum);
}

export function computeRenewalDates(
  startsAt: Date,
  billingCycle: BillingCycle
): { renewsAt: Date | null; expiresAt: Date | null; graceEndsAt: Date | null } {
  if (billingCycle === "one_time" || billingCycle === "custom") {
    return { renewsAt: null, expiresAt: null, graceEndsAt: null };
  }
  const renewsAt = new Date(startsAt.getTime());
  if (billingCycle === "monthly") {
    renewsAt.setUTCMonth(renewsAt.getUTCMonth() + 1);
  } else if (billingCycle === "annual") {
    renewsAt.setUTCFullYear(renewsAt.getUTCFullYear() + 1);
  }
  const expiresAt = new Date(renewsAt.getTime());
  const graceEndsAt = new Date(expiresAt.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { renewsAt, expiresAt, graceEndsAt };
}

export function computeInvoiceStatus(params: {
  totalMinor: number;
  paidMinor: number;
  dueAt: Date;
  currentStatus: string;
  now?: Date;
}): "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "void" | "refunded" {
  if (params.currentStatus === "void" || params.currentStatus === "refunded") {
    return params.currentStatus;
  }
  if (params.paidMinor >= params.totalMinor && params.totalMinor > 0) {
    return "paid";
  }
  if (params.paidMinor > 0 && params.paidMinor < params.totalMinor) {
    return "partially_paid";
  }
  const now = params.now ?? new Date();
  if (now > params.dueAt) {
    return "overdue";
  }
  return "issued";
}

export function calculateMrrByCurrency(
  subs: Array<{
    status: string;
    billingCycle: BillingCycle;
    agreedAmountMinor: number;
    currency: SupportedCurrency;
  }>
): Record<SupportedCurrency, number> {
  const totals: Record<SupportedCurrency, number> = { EGP: 0, SAR: 0, AED: 0, USD: 0 };
  for (const sub of subs) {
    if (sub.status !== "active" && sub.status !== "grace_period") continue;
    if (sub.billingCycle === "monthly") {
      totals[sub.currency] += sub.agreedAmountMinor;
    } else if (sub.billingCycle === "annual") {
      totals[sub.currency] += Math.round(sub.agreedAmountMinor / 12);
    }
  }
  return totals;
}

export async function verifyPaymentTransaction(params: {
  paymentId: string;
  adminUserId: string;
  approve: boolean;
  notes?: string;
}): Promise<{ paymentStatus: string; invoiceStatus: string }> {
  const result = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.id, params.paymentId))
      .limit(1);

    if (!payment) {
      throw new Error("Payment record not found.");
    }
    if (payment.status !== "pending_verification") {
      throw new Error(`Payment already processed with status=${payment.status}.`);
    }

    const nextPaymentStatus = params.approve ? "verified" : "rejected";
    await tx
      .update(payments)
      .set({
        status: nextPaymentStatus,
        verifiedByUserId: params.adminUserId,
        verifiedAt: new Date(),
        proofNotes: params.notes ? `${payment.proofNotes ?? ""}\n${params.notes}`.trim() : payment.proofNotes,
      })
      .where(eq(payments.id, payment.id));

    const [invoice] = await tx
      .select()
      .from(invoices)
      .where(eq(invoices.id, payment.invoiceId))
      .limit(1);

    if (!invoice) {
      throw new Error("Associated invoice not found.");
    }

    const nextPaidMinor = params.approve
      ? invoice.paidMinor + payment.amountMinor
      : invoice.paidMinor;

    const nextInvoiceStatus = computeInvoiceStatus({
      totalMinor: invoice.totalMinor,
      paidMinor: nextPaidMinor,
      dueAt: invoice.dueAt,
      currentStatus: invoice.status,
    });

    await tx
      .update(invoices)
      .set({
        paidMinor: sql`${nextPaidMinor}`,
        status: nextInvoiceStatus,
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, invoice.id));

    return {
      clientId: payment.clientId,
      invoiceNumber: invoice.invoiceNumber,
      paymentStatus: nextPaymentStatus,
      invoiceStatus: nextInvoiceStatus,
    };
  });

  await recordAuditLog({
    actorUserId: params.adminUserId,
    clientId: result.clientId,
    action: params.approve ? "payment.verified" : "payment.rejected",
    resourceType: "payment",
    resourceId: params.paymentId,
    metadata: { invoiceNumber: result.invoiceNumber, invoiceStatus: result.invoiceStatus },
  });

  await createNotification({
    clientId: result.clientId,
    audience: "client",
    severity: params.approve ? "success" : "warning",
    titleEn: params.approve
      ? `Payment verified for ${result.invoiceNumber}`
      : `Payment requires review (${result.invoiceNumber})`,
    titleAr: params.approve
      ? `تم توثيق الدفعة للفاتورة ${result.invoiceNumber}`
      : `الدفعة للفاتورة ${result.invoiceNumber} تحتاج مراجعة`,
    bodyEn: `Invoice status updated to ${result.invoiceStatus}.`,
    bodyAr: `تم تحديث حالة الفاتورة إلى ${result.invoiceStatus}.`,
    linkUrl: "/portal/payments",
  });

  return {
    paymentStatus: result.paymentStatus,
    invoiceStatus: result.invoiceStatus,
  };
}
