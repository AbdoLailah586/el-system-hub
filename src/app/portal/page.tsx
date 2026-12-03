import { eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import {
  clients,
  integrations,
  projects,
  subscriptions,
  supportTickets,
  usageLimits,
  usageRecords,
} from "@/db/schema";
import { requirePortalPage } from "@/lib/auth/page-guards";
import { formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { QuotaProgressBar } from "@/components/charts/metrics-chart";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function PortalOverviewPage() {
  const { clientId } = await requirePortalPage();
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("portal.overview");
  const tCommon = await getTranslations("common");

  const data = await withTenantContext({ clientId }, async (tx) => {
    const [clientRows, subRows, projRows, limitRows, usageRows, intRows, ticketRows] =
      await Promise.all([
        tx.select().from(clients).where(eq(clients.id, clientId)).limit(1),
        tx.select().from(subscriptions).where(eq(subscriptions.clientId, clientId)),
        tx.select().from(projects).where(eq(projects.clientId, clientId)),
        tx.select().from(usageLimits).where(eq(usageLimits.clientId, clientId)),
        tx.select().from(usageRecords).where(eq(usageRecords.clientId, clientId)),
        tx.select().from(integrations).where(eq(integrations.clientId, clientId)),
        tx.select().from(supportTickets).where(eq(supportTickets.clientId, clientId)),
      ]);

    return {
      client: clientRows[0],
      subscription: subRows[0] ?? null,
      projects: projRows,
      limits: limitRows,
      usage: usageRows,
      integrations: intRows,
      openTickets: ticketRows.filter((tk) => tk.status !== "closed" && tk.status !== "resolved").length,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink">
          {data.client
            ? pickLocalized(locale, data.client.businessNameEn, data.client.businessNameAr)
            : t("title")}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">{t("subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-ink-muted">{t("activePackage")}</div>
          <div className="mt-2 font-semibold text-base text-ink">
            {data.subscription
              ? data.subscription.customName || tCommon(`cycles.${data.subscription.billingCycle}`)
              : "—"}
          </div>
          {data.subscription ? (
            <div className="mt-1 font-mono text-xs text-primary">
              {formatMoneyMinor(
                data.subscription.agreedAmountMinor,
                data.subscription.currency as SupportedCurrency,
                locale
              )}
            </div>
          ) : null}
        </Card>

        <Card className="p-4">
          <div className="text-xs text-ink-muted">{t("serviceStatus")}</div>
          <div className="mt-2">
            <StatusBadge tone={statusTone(data.client?.status || "onboarding")}>
              {tCommon(`status.${data.client?.status || "onboarding"}`)}
            </StatusBadge>
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-ink-muted">{t("openTickets")}</div>
          <div className="mt-2 font-mono text-2xl font-bold text-ink">{data.openTickets}</div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-ink-muted">Projects</div>
          <div className="mt-2 font-mono text-2xl font-bold text-ink">{data.projects.length}</div>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>{t("usageHealth")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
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
        </CardContent>
      </Card>
    </div>
  );
}
