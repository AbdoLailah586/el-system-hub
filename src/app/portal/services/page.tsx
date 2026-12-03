import { asc, eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { services, subscriptionItems } from "@/db/schema";
import { requirePortalPage } from "@/lib/auth/page-guards";
import { pickLocalized } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { UpgradeRequestButton } from "@/components/portal/upgrade-button";

export const dynamic = "force-dynamic";

export default async function PortalServicesPage() {
  const { clientId } = await requirePortalPage();
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("portal.services");

  const data = await withTenantContext({ clientId }, async (tx) => {
    const [enabledItems, allServices] = await Promise.all([
      tx.select().from(subscriptionItems).where(eq(subscriptionItems.clientId, clientId)),
      tx.select().from(services).where(eq(services.isActive, true)).orderBy(asc(services.sortOrder)),
    ]);
    return {
      enabledServiceIds: new Set(
        enabledItems.filter((i) => i.status === "active").map((i) => i.serviceId)
      ),
      allServices,
    };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("title")}</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.allServices.map((svc) => {
          const isEnabled = data.enabledServiceIds.has(svc.id);
          const name = pickLocalized(locale, svc.nameEn, svc.nameAr);
          return (
            <Card key={svc.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <StatusBadge tone={isEnabled ? "success" : "neutral"}>
                  {isEnabled ? t("included") : t("availableUpgrade")}
                </StatusBadge>
                <h3 className="font-semibold text-base text-ink">{name}</h3>
                <p className="text-xs text-ink-muted">
                  {pickLocalized(locale, svc.summaryEn, svc.summaryAr)}
                </p>
              </div>
              {!isEnabled ? (
                <UpgradeRequestButton
                  serviceSlug={svc.slug}
                  serviceName={name}
                  label={t("requestUpgrade")}
                />
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
