import { eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { subscriptions, usageLimits, usageRecords } from "@/db/schema";
import { requirePortalPage } from "@/lib/auth/page-guards";
import { formatDate, formatMoneyMinor, type SupportedCurrency } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { QuotaProgressBar } from "@/components/charts/metrics-chart";

export const dynamic = "force-dynamic";

export default async function PortalSubscriptionPage() {
  const { clientId } = await requirePortalPage();
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("portal.nav");
  const tCommon = await getTranslations("common");

  const data = await withTenantContext({ clientId }, async (tx) => {
    const [subs, limits, usage] = await Promise.all([
      tx.select().from(subscriptions).where(eq(subscriptions.clientId, clientId)),
      tx.select().from(usageLimits).where(eq(usageLimits.clientId, clientId)),
      tx.select().from(usageRecords).where(eq(usageRecords.clientId, clientId)),
    ]);
    return { subs, limits, usage };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("subscription")}</h2>

      {data.subs.length === 0 ? (
        <EmptyState title={tCommon("empty.noRecords")} />
      ) : (
        <div className="space-y-4">
          {data.subs.map((s) => (
            <Card key={s.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-base text-ink">
                  {s.customName || tCommon(`cycles.${s.billingCycle}`)}
                </div>
                <div className="text-xs text-ink-muted mt-1">
                  {formatDate(s.startsAt, locale)} → {formatDate(s.renewsAt, locale)}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-lg font-bold text-ink">
                  {formatMoneyMinor(s.agreedAmountMinor, s.currency as SupportedCurrency, locale)}
                </span>
                <StatusBadge tone={statusTone(s.status)}>{tCommon(`status.${s.status}`)}</StatusBadge>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card className="p-5 space-y-4">
        {data.limits.length === 0 ? (
          <EmptyState title={tCommon("empty.noRecords")} />
        ) : (
          data.limits.map((lim) => {
            const rec = data.usage.find((u) => u.metricKey === lim.metricKey);
            return (
              <QuotaProgressBar
                key={lim.id}
                label={lim.metricKey}
                consumed={rec?.consumedValue ?? 0}
                limit={lim.limitValue}
              />
            );
          })
        )}
      </Card>
    </div>
  );
}
