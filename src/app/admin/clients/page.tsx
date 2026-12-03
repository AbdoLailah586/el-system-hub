import { desc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { clients } from "@/db/schema";
import { ClientsPanel } from "@/components/admin/clients-panel";

export const dynamic = "force-dynamic";

export default async function AdminClientsPage() {
  await requireAdminPage("clients.read");
  const t = await getTranslations("admin.clients");
  const rows = await withTenantContext({ bypassRls: true }, (tx) =>
    tx.select().from(clients).orderBy(desc(clients.createdAt))
  );

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("title")}</h2>
      <ClientsPanel initialClients={rows} />
    </div>
  );
}
