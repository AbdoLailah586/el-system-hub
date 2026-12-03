import { desc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { clients, integrations, notificationRules } from "@/db/schema";
import { listPaymentGatewayAdapters } from "@/modules/integrations/providers";
import { IntegrationsPanel } from "@/components/admin/integrations-panel";

export const dynamic = "force-dynamic";

export default async function AdminIntegrationsPage() {
  await requireAdminPage("integrations.write");
  const t = await getTranslations("admin.nav");
  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [clientRows, intRows, ruleRows] = await Promise.all([
      tx.select({ id: clients.id, brandName: clients.brandName }).from(clients),
      tx.select().from(integrations).orderBy(desc(integrations.updatedAt)),
      tx.select().from(notificationRules),
    ]);
    return {
      clients: clientRows,
      integrations: intRows,
      rules: ruleRows,
      paymentAdapters: listPaymentGatewayAdapters(),
    };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("integrations")}</h2>
      <IntegrationsPanel {...data} />
    </div>
  );
}
