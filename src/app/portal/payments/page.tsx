import { desc, eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { invoices, payments } from "@/db/schema";
import { requirePortalPage } from "@/lib/auth/page-guards";
import { formatDate, formatMoneyMinor, type SupportedCurrency } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function PortalPaymentsPage() {
  const { clientId } = await requirePortalPage();
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("portal.nav");
  const tCommon = await getTranslations("common");

  const data = await withTenantContext({ clientId }, async (tx) => {
    const [invRows, payRows] = await Promise.all([
      tx.select().from(invoices).where(eq(invoices.clientId, clientId)).orderBy(desc(invoices.issuedAt)),
      tx.select().from(payments).where(eq(payments.clientId, clientId)).orderBy(desc(payments.createdAt)),
    ]);
    return { invoices: invRows, payments: payRows };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("payments")}</h2>

      {data.invoices.length === 0 ? (
        <EmptyState title={tCommon("empty.noRecords")} />
      ) : (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="border-b border-border text-ink-muted">
              <tr>
                <th className="p-2 text-start">Invoice</th>
                <th className="p-2 text-start">Total</th>
                <th className="p-2 text-start">Paid</th>
                <th className="p-2 text-start">Due</th>
                <th className="p-2 text-start">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="p-2 font-mono">{inv.invoiceNumber}</td>
                  <td className="p-2 font-mono">{formatMoneyMinor(inv.totalMinor, inv.currency as SupportedCurrency, locale)}</td>
                  <td className="p-2 font-mono">{formatMoneyMinor(inv.paidMinor, inv.currency as SupportedCurrency, locale)}</td>
                  <td className="p-2">{formatDate(inv.dueAt, locale)}</td>
                  <td className="p-2"><StatusBadge tone={statusTone(inv.status)}>{tCommon(`status.${inv.status}`)}</StatusBadge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {data.payments.length > 0 ? (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="border-b border-border text-ink-muted">
              <tr>
                <th className="p-2 text-start">Method</th>
                <th className="p-2 text-start">Reference</th>
                <th className="p-2 text-start">Amount</th>
                <th className="p-2 text-start">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td className="p-2">{p.method}</td>
                  <td className="p-2 font-mono">{p.referenceCode || "—"}</td>
                  <td className="p-2 font-mono">{formatMoneyMinor(p.amountMinor, p.currency as SupportedCurrency, locale)}</td>
                  <td className="p-2"><StatusBadge tone={statusTone(p.status)}>{tCommon(`status.${p.status}`)}</StatusBadge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}
    </div>
  );
}
