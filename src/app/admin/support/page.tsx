import { desc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { supportTickets } from "@/db/schema";
import { SupportPanel } from "@/components/admin/support-panel";

export const dynamic = "force-dynamic";

export default async function AdminSupportPage() {
  await requireAdminPage("support.write");
  const t = await getTranslations("admin.nav");
  const tickets = await withTenantContext({ bypassRls: true }, (tx) =>
    tx.select().from(supportTickets).orderBy(desc(supportTickets.updatedAt))
  );

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("support")}</h2>
      <SupportPanel tickets={tickets} />
    </div>
  );
}
