import { asc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { packages, services } from "@/db/schema";
import { PackagesPanel } from "@/components/admin/packages-panel";

export const dynamic = "force-dynamic";

export default async function AdminPackagesPage() {
  await requireAdminPage("catalog.read");
  const t = await getTranslations("admin.nav");
  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [pkgRows, svcRows] = await Promise.all([
      tx.select().from(packages).orderBy(asc(packages.sortOrder)),
      tx.select().from(services).orderBy(asc(services.sortOrder)),
    ]);
    return { packages: pkgRows, services: svcRows };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("packages")}</h2>
      <PackagesPanel packages={data.packages} services={data.services} />
    </div>
  );
}
