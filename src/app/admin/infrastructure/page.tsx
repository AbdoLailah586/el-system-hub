import { desc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { clients, databaseResources, domains, hostingResources, projects } from "@/db/schema";
import { InfraPanel } from "@/components/admin/infra-panel";

export const dynamic = "force-dynamic";

export default async function AdminInfrastructurePage() {
  await requireAdminPage("infra.read");
  const t = await getTranslations("admin.nav");
  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [clientRows, projRows, domRows, hostRows, dbRows] = await Promise.all([
      tx.select({ id: clients.id, brandName: clients.brandName }).from(clients),
      tx.select().from(projects).orderBy(desc(projects.createdAt)),
      tx.select().from(domains).orderBy(domains.expiresAt),
      tx.select().from(hostingResources),
      tx.select().from(databaseResources),
    ]);
    return {
      clients: clientRows,
      projects: projRows,
      domains: domRows,
      hosting: hostRows,
      databases: dbRows,
    };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("infrastructure")}</h2>
      <InfraPanel {...data} />
    </div>
  );
}
