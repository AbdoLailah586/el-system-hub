import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { integrations } from "@/db/schema";
import { requirePortalPage } from "@/lib/auth/page-guards";
import { PortalIntegrationsPanel } from "@/components/portal/integrations-panel";

export const dynamic = "force-dynamic";

export default async function PortalIntegrationsPage() {
  const { clientId } = await requirePortalPage();
  const t = await getTranslations("portal.integrations");
  const rows = await withTenantContext({ clientId }, (tx) =>
    tx.select().from(integrations).where(eq(integrations.clientId, clientId))
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink">{t("title")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("subtitle")}</p>
      </div>
      <PortalIntegrationsPanel integrations={rows} />
    </div>
  );
}
