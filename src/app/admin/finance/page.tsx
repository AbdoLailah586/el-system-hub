import { desc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { clients, invoices, payments } from "@/db/schema";
import { FinancePanel } from "@/components/admin/finance-panel";

export const dynamic = "force-dynamic";

export default async function AdminFinancePage() {
  await requireAdminPage("billing.read");
  const t = await getTranslations("admin.finance");
  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [clientRows, invRows, payRows] = await Promise.all([
      tx.select({ id: clients.id, brandName: clients.brandName }).from(clients),
      tx.select().from(invoices).orderBy(desc(invoices.issuedAt)),
      tx.select().from(payments).orderBy(desc(payments.createdAt)),
    ]);
    return { clients: clientRows, invoices: invRows, payments: payRows };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("title")}</h2>
      <FinancePanel clients={data.clients} invoices={data.invoices} payments={data.payments} />
    </div>
  );
}
