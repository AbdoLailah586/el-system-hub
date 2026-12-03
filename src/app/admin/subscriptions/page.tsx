import { desc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { clients, packages, subscriptions } from "@/db/schema";
import { SubscriptionsPanel } from "@/components/admin/subscriptions-panel";

export const dynamic = "force-dynamic";

export default async function AdminSubscriptionsPage() {
  await requireAdminPage("billing.read");
  const t = await getTranslations("admin.nav");
  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [clientRows, pkgRows, subRows] = await Promise.all([
      tx.select({ id: clients.id, brandName: clients.brandName }).from(clients),
      tx.select({ id: packages.id, nameEn: packages.nameEn, nameAr: packages.nameAr }).from(packages),
      tx.select().from(subscriptions).orderBy(desc(subscriptions.createdAt)),
    ]);
    return { clients: clientRows, packages: pkgRows, subscriptions: subRows };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("subscriptions")}</h2>
      <SubscriptionsPanel
        clients={data.clients}
        packages={data.packages}
        subscriptions={data.subscriptions}
      />
    </div>
  );
}
