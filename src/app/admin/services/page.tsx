import { asc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { serviceCategories, services } from "@/db/schema";
import { ServicesPanel } from "@/components/admin/services-panel";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  await requireAdminPage("catalog.read");
  const t = await getTranslations("admin.nav");
  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [categories, svcRows] = await Promise.all([
      tx.select().from(serviceCategories).orderBy(asc(serviceCategories.sortOrder)),
      tx.select().from(services).orderBy(asc(services.sortOrder)),
    ]);
    return { categories, services: svcRows };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("services")}</h2>
      <ServicesPanel categories={data.categories} services={data.services} />
    </div>
  );
}
