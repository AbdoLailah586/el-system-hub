import { desc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { leads } from "@/db/schema";
import { LeadsPanel } from "@/components/admin/leads-panel";

export const dynamic = "force-dynamic";

export default async function AdminLeadsPage() {
  await requireAdminPage("leads.read");
  const t = await getTranslations("admin.nav");
  const rows = await withTenantContext({ bypassRls: true }, (tx) =>
    tx.select().from(leads).orderBy(desc(leads.createdAt))
  );

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("leads")}</h2>
      <LeadsPanel initialLeads={rows} />
    </div>
  );
}
