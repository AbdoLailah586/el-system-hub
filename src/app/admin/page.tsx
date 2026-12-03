import Link from "next/link";
import { desc } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import {
  auditLogs,
  clients,
  domains,
  invoices,
  leads,
  notifications,
  payments,
  projects,
  subscriptions,
  usageLimits,
} from "@/db/schema";
import { formatDateTime, formatMoneyMinor, formatNumber, pickLocalized } from "@/lib/i18n/format";
import { calculateMrrByCurrency } from "@/modules/billing/engine";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SparklineAreaChart } from "@/components/charts/metrics-chart";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdminPage("admin.overview.read");
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("admin.overview");
  const tCommon = await getTranslations("common");

  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 86_400_000);

  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [
      clientRows,
      leadRows,
      projectRows,
      subRows,
      invoiceRows,
      paymentRows,
      domainRows,
      notifRows,
      auditRows,
      limitRows,
    ] = await Promise.all([
      tx.select().from(clients),
      tx.select().from(leads),
      tx.select().from(projects),
      tx.select().from(subscriptions),
      tx.select().from(invoices).orderBy(desc(invoices.issuedAt)),
      tx.select().from(payments),
      tx.select().from(domains),
      tx.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(8),
      tx.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8),
      tx.select().from(usageLimits),
    ]);

    const activeClients = clientRows.filter((c) => c.status === "active").length;
    const newLeads = leadRows.filter((l) => l.status === "new").length;
    const activeProjects = projectRows.filter(
      (p) => p.status !== "archived" && p.status !== "discovery"
    ).length;
    const attentionProjects = projectRows.filter((p) => p.status === "maintenance").length;
    const activeSubs = subRows.filter(
      (s) => s.status === "active" || s.status === "grace_period"
    );

    const mrr = calculateMrrByCurrency(
      subRows.map((s) => ({
        status: s.status,
        billingCycle: s.billingCycle,
        agreedAmountMinor: s.agreedAmountMinor,
        currency: s.currency,
      }))
    );

    const verifiedOneTimeMinor = paymentRows
      .filter((p) => p.status === "verified" && p.currency === "EGP")
      .reduce((acc, p) => acc + p.amountMinor, 0);

    const outstandingMinor = invoiceRows
      .filter((i) => ["issued", "partially_paid", "overdue"].includes(i.status) && i.currency === "EGP")
      .reduce((acc, i) => acc + Math.max(0, i.totalMinor - i.paidMinor), 0);

    const upcomingRenewals = subRows.filter(
      (s) => s.renewsAt && s.renewsAt >= now && s.renewsAt <= in30Days
    ).length;

    const expiringDomains = domainRows.filter(
      (d) => d.expiresAt >= now && d.expiresAt <= in30Days
    ).length;

    const recentInvoiceSeries = invoiceRows.slice(0, 6).reverse();

    return {
      totalClients: clientRows.length,
      activeClients,
      newLeads,
      activeProjects,
      attentionProjects,
      activeSubscriptions: activeSubs.length,
      mrrEgp: mrr.EGP,
      verifiedOneTimeMinor,
      outstandingMinor,
      upcomingRenewals,
      expiringDomains,
      usageLimitsCount: limitRows.length,
      notifications: notifRows,
      audits: auditRows,
      chartValues: recentInvoiceSeries.map((i) => Math.round(i.totalMinor / 100)),
      chartLabels: recentInvoiceSeries.map((i) => i.invoiceNumber.slice(-5)),
    };
  });

  const kpis = [
    { label: t("totalClients"), value: formatNumber(data.totalClients, locale), href: "/admin/clients" },
    { label: t("activeClients"), value: formatNumber(data.activeClients, locale), href: "/admin/clients" },
    { label: t("newLeads"), value: formatNumber(data.newLeads, locale), href: "/admin/leads" },
    { label: t("activeProjects"), value: formatNumber(data.activeProjects, locale), href: "/admin/infrastructure" },
    { label: t("activeSubscriptions"), value: formatNumber(data.activeSubscriptions, locale), href: "/admin/subscriptions" },
    { label: t("mrr"), value: formatMoneyMinor(data.mrrEgp, "EGP", locale), href: "/admin/finance" },
    { label: t("oneTimeRevenue"), value: formatMoneyMinor(data.verifiedOneTimeMinor, "EGP", locale), href: "/admin/finance" },
    { label: t("outstandingPayments"), value: formatMoneyMinor(data.outstandingMinor, "EGP", locale), href: "/admin/finance" },
    { label: t("upcomingRenewals"), value: formatNumber(data.upcomingRenewals, locale), href: "/admin/subscriptions" },
    { label: t("expiringDomains"), value: formatNumber(data.expiringDomains, locale), href: "/admin/infrastructure" },
    { label: t("attentionProjects"), value: formatNumber(data.attentionProjects, locale), href: "/admin/infrastructure" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-ink">{t("title")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => (
          <Link key={idx} href={kpi.href}>
            <Card className="p-4 hover:border-secondary hover:-translate-y-0.5">
              <div className="text-xs font-medium text-ink-muted">{kpi.label}</div>
              <div className="mt-2 font-mono text-2xl font-bold text-ink tabular-nums">
                {kpi.value}
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>{t("mrr")}</CardTitle>
          </CardHeader>
          <CardContent>
            {data.chartValues.length === 0 ? (
              <EmptyState
                title={tCommon("empty.noRecords")}
                description={tCommon("empty.noDataNote")}
              />
            ) : (
              <SparklineAreaChart values={data.chartValues} labels={data.chartLabels} />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{t("alerts")}</CardTitle>
          </CardHeader>
          <CardContent>
            {data.notifications.length === 0 ? (
              <EmptyState title={tCommon("empty.noRecords")} />
            ) : (
              <div className="space-y-3">
                {data.notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded border border-border bg-surface-low p-3 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-ink">
                        {pickLocalized(locale, n.titleEn, n.titleAr)}
                      </div>
                      <div className="text-xs text-ink-muted mt-0.5">
                        {pickLocalized(locale, n.bodyEn, n.bodyAr)}
                      </div>
                    </div>
                    <StatusBadge tone={statusTone(n.severity)}>{n.severity}</StatusBadge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("recentActivity")}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.audits.length === 0 ? (
            <EmptyState title={tCommon("empty.noRecords")} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-border text-ink-muted">
                  <tr>
                    <th className="py-2 text-start font-medium">Action</th>
                    <th className="py-2 text-start font-medium">Resource</th>
                    <th className="py-2 text-start font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.audits.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 font-mono text-ink">{a.action}</td>
                      <td className="py-2.5 text-ink-muted">{a.resourceType}</td>
                      <td className="py-2.5 text-ink-muted">{formatDateTime(a.createdAt, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
