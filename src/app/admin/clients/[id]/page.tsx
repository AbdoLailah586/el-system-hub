import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import {
  auditLogs,
  clients,
  databaseResources,
  domains,
  hostingResources,
  integrations,
  invoices,
  payments,
  projects,
  services,
  subscriptionItems,
  subscriptions,
  supportTickets,
  usageLimits,
  usageRecords,
} from "@/db/schema";
import { formatDate, formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { QuotaProgressBar } from "@/components/charts/metrics-chart";

export const dynamic = "force-dynamic";

const TAB_KEYS = [
  "overview",
  "projects",
  "services",
  "subscriptions",
  "payments",
  "invoices",
  "domains",
  "hosting",
  "databases",
  "usage",
  "integrations",
  "support",
  "activity",
] as const;

type ClientTab = (typeof TAB_KEYS)[number];

export default async function AdminClient360Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireAdminPage("clients.read");
  const { id } = await params;
  const { tab } = await searchParams;
  const activeTab: ClientTab = TAB_KEYS.includes(tab as ClientTab)
    ? (tab as ClientTab)
    : "overview";

  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("admin.clients");
  const tCommon = await getTranslations("common");

  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [client] = await tx.select().from(clients).where(eq(clients.id, id)).limit(1);
    if (!client) return null;

    const [
      projRows,
      subRows,
      subItemRows,
      allServices,
      payRows,
      invRows,
      domRows,
      hostRows,
      dbRows,
      limitRows,
      usageRows,
      intRows,
      ticketRows,
      auditRows,
    ] = await Promise.all([
      activeTab === "overview" || activeTab === "projects"
        ? tx.select().from(projects).where(eq(projects.clientId, id))
        : Promise.resolve([]),
      activeTab === "overview" || activeTab === "subscriptions"
        ? tx.select().from(subscriptions).where(eq(subscriptions.clientId, id))
        : Promise.resolve([]),
      activeTab === "services"
        ? tx.select().from(subscriptionItems).where(eq(subscriptionItems.clientId, id))
        : Promise.resolve([]),
      activeTab === "services" ? tx.select().from(services) : Promise.resolve([]),
      activeTab === "payments"
        ? tx.select().from(payments).where(eq(payments.clientId, id)).orderBy(desc(payments.createdAt))
        : Promise.resolve([]),
      activeTab === "invoices"
        ? tx.select().from(invoices).where(eq(invoices.clientId, id)).orderBy(desc(invoices.issuedAt))
        : Promise.resolve([]),
      activeTab === "overview" || activeTab === "domains"
        ? tx.select().from(domains).where(eq(domains.clientId, id))
        : Promise.resolve([]),
      activeTab === "hosting"
        ? tx.select().from(hostingResources).where(eq(hostingResources.clientId, id))
        : Promise.resolve([]),
      activeTab === "overview" || activeTab === "databases"
        ? tx.select().from(databaseResources).where(eq(databaseResources.clientId, id))
        : Promise.resolve([]),
      activeTab === "usage"
        ? tx.select().from(usageLimits).where(eq(usageLimits.clientId, id))
        : Promise.resolve([]),
      activeTab === "usage"
        ? tx.select().from(usageRecords).where(eq(usageRecords.clientId, id))
        : Promise.resolve([]),
      activeTab === "integrations"
        ? tx.select().from(integrations).where(eq(integrations.clientId, id))
        : Promise.resolve([]),
      activeTab === "support"
        ? tx.select().from(supportTickets).where(eq(supportTickets.clientId, id))
        : Promise.resolve([]),
      activeTab === "activity"
        ? tx
            .select()
            .from(auditLogs)
            .where(eq(auditLogs.clientId, id))
            .orderBy(desc(auditLogs.createdAt))
            .limit(30)
        : Promise.resolve([]),
    ]);

    return {
      client,
      projects: projRows,
      subscriptions: subRows,
      subItems: subItemRows,
      servicesMap: new Map(allServices.map((s) => [s.id, s])),
      payments: payRows,
      invoices: invRows,
      domains: domRows,
      hosting: hostRows,
      databases: dbRows,
      limits: limitRows,
      usage: usageRows,
      integrations: intRows,
      tickets: ticketRows,
      audits: auditRows,
    };
  });

  if (!data) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-ink">{data.client.brandName}</h2>
            <StatusBadge tone={statusTone(data.client.status)}>
              {tCommon(`status.${data.client.status}`)}
            </StatusBadge>
          </div>
          <p className="text-xs text-ink-muted mt-1 font-mono">
            {data.client.code} • {data.client.ownerName} • {data.client.email}
          </p>
        </div>
        <Link href="/admin/clients">
          <Button variant="secondary" size="sm">{tCommon("actions.back")}</Button>
        </Link>
      </div>

      {/* 13 Client 360° Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {TAB_KEYS.map((key) => (
          <Link
            key={key}
            href={`/admin/clients/${id}?tab=${key}`}
            className={
              activeTab === key
                ? "rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                : "rounded bg-surface border border-border px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
            }
          >
            {t(`tabs.${key}`)}
          </Link>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader><CardTitle>{t("tabs.overview")}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div><span className="text-ink-muted">EN:</span> {data.client.businessNameEn}</div>
              <div><span className="text-ink-muted">AR:</span> {data.client.businessNameAr}</div>
              <div><span className="text-ink-muted">{t("industry")}:</span> {data.client.industry}</div>
              <div><span className="text-ink-muted">Phone:</span> {data.client.phone}</div>
              <div><span className="text-ink-muted">Currency:</span> {data.client.defaultCurrency}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Counts</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs font-mono">
              <div>Projects: {data.projects.length}</div>
              <div>Subscriptions: {data.subscriptions.length}</div>
              <div>Domains: {data.domains.length}</div>
              <div>Databases: {data.databases.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Technical Notes</CardTitle></CardHeader>
            <CardContent className="text-xs text-ink-muted whitespace-pre-wrap">
              {data.client.technicalNotes || tCommon("empty.noRecords")}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "projects" && (
        data.projects.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.projects.map((p) => (
              <Card key={p.id} className="p-5 space-y-2">
                <div className="flex justify-between">
                  <span className="font-semibold text-ink">{pickLocalized(locale, p.nameEn, p.nameAr)}</span>
                  <StatusBadge tone={statusTone(p.status)}>{p.status}</StatusBadge>
                </div>
                <p className="text-xs text-ink-muted">{pickLocalized(locale, p.descriptionEn, p.descriptionAr)}</p>
                <div className="text-xs font-mono text-primary">{p.prodUrl || p.devUrl || p.githubRepo || "—"}</div>
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === "services" && (
        data.subItems.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.subItems.map((item) => {
              const svc = data.servicesMap.get(item.serviceId);
              return (
                <Card key={item.id} className="p-4 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-ink">
                      {svc ? pickLocalized(locale, svc.nameEn, svc.nameAr) : item.serviceId}
                    </div>
                    <div className="text-xs text-ink-muted">{item.notes || "—"}</div>
                  </div>
                  <StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge>
                </Card>
              );
            })}
          </div>
        )
      )}

      {activeTab === "subscriptions" && (
        data.subscriptions.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <div className="space-y-3">
            {data.subscriptions.map((s) => (
              <Card key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-ink">{s.customName || s.billingCycle}</div>
                  <div className="text-xs text-ink-muted">
                    {formatDate(s.startsAt, locale)} → {formatDate(s.renewsAt, locale)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-ink">
                    {formatMoneyMinor(s.agreedAmountMinor, s.currency as SupportedCurrency, locale)}
                  </span>
                  <StatusBadge tone={statusTone(s.status)}>{tCommon(`status.${s.status}`)}</StatusBadge>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === "payments" && (
        data.payments.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <Card className="p-4 overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead><tr className="border-b border-border text-ink-muted"><th className="p-2 text-start">Method</th><th className="p-2 text-start">Ref</th><th className="p-2 text-start">Amount</th><th className="p-2 text-start">Status</th></tr></thead>
              <tbody className="divide-y divide-border">
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="p-2">{p.method}</td>
                    <td className="p-2 font-mono">{p.referenceCode || "—"}</td>
                    <td className="p-2 font-mono">{formatMoneyMinor(p.amountMinor, p.currency as SupportedCurrency, locale)}</td>
                    <td className="p-2"><StatusBadge tone={statusTone(p.status)}>{tCommon(`status.${p.status}`)}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      )}

      {activeTab === "invoices" && (
        data.invoices.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <Card className="p-4 overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead><tr className="border-b border-border text-ink-muted"><th className="p-2 text-start">#</th><th className="p-2 text-start">Total</th><th className="p-2 text-start">Paid</th><th className="p-2 text-start">Due</th><th className="p-2 text-start">Status</th></tr></thead>
              <tbody className="divide-y divide-border">
                {data.invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="p-2 font-mono">{inv.invoiceNumber}</td>
                    <td className="p-2 font-mono">{formatMoneyMinor(inv.totalMinor, inv.currency as SupportedCurrency, locale)}</td>
                    <td className="p-2 font-mono">{formatMoneyMinor(inv.paidMinor, inv.currency as SupportedCurrency, locale)}</td>
                    <td className="p-2">{formatDate(inv.dueAt, locale)}</td>
                    <td className="p-2"><StatusBadge tone={statusTone(inv.status)}>{tCommon(`status.${inv.status}`)}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      )}

      {activeTab === "domains" && (
        data.domains.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.domains.map((d) => (
              <Card key={d.id} className="p-4 flex justify-between items-center">
                <div>
                  <div className="font-mono text-sm font-semibold text-ink">{d.domainName}</div>
                  <div className="text-xs text-ink-muted">{d.registrar} • {formatDate(d.expiresAt, locale)}</div>
                </div>
                <StatusBadge tone={statusTone(d.sslStatus)}>SSL: {d.sslStatus}</StatusBadge>
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === "hosting" && (
        data.hosting.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.hosting.map((h) => (
              <Card key={h.id} className="p-4 space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold text-sm">{h.provider} — {h.planName}</span>
                  <StatusBadge tone={statusTone(h.status)}>{h.status}</StatusBadge>
                </div>
                <div className="text-xs font-mono text-ink-muted">{h.productionUrl || h.environment}</div>
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === "databases" && (
        data.databases.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.databases.map((dbRes) => (
              <Card key={dbRes.id} className="p-4 space-y-1">
                <div className="flex justify-between">
                  <span className="font-mono text-sm font-semibold">{dbRes.identifier}</span>
                  <StatusBadge tone={statusTone(dbRes.status)}>{dbRes.status}</StatusBadge>
                </div>
                <div className="text-xs text-ink-muted">
                  {dbRes.provider} • {dbRes.databaseName} ({dbRes.environment})
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === "usage" && (
        data.limits.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <Card className="p-5 space-y-4">
            {data.limits.map((lim) => {
              const rec = data.usage.find((u) => u.metricKey === lim.metricKey);
              return (
                <QuotaProgressBar
                  key={lim.id}
                  label={lim.metricKey}
                  consumed={rec?.consumedValue ?? 0}
                  limit={lim.limitValue}
                />
              );
            })}
          </Card>
        )
      )}

      {activeTab === "integrations" && (
        data.integrations.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.integrations.map((intg) => (
              <Card key={intg.id} className="p-4 flex justify-between items-center">
                <div>
                  <div className="font-semibold text-sm">{intg.provider}</div>
                  <div className="text-xs text-ink-muted">{intg.accountIdentifier || "—"}</div>
                </div>
                <StatusBadge tone={statusTone(intg.status)}>
                  {tCommon(`status.${intg.status}`)}
                </StatusBadge>
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === "support" && (
        data.tickets.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <div className="space-y-3">
            {data.tickets.map((tk) => (
              <Card key={tk.id} className="p-4 flex justify-between items-center">
                <div>
                  <span className="font-mono text-xs text-primary">{tk.ticketNumber}</span>
                  <div className="font-semibold text-sm text-ink">{tk.subject}</div>
                </div>
                <StatusBadge tone={statusTone(tk.status)}>{tCommon(`status.${tk.status}`)}</StatusBadge>
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === "activity" && (
        data.audits.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : (
          <Card className="p-4 space-y-2 text-xs">
            {data.audits.map((a) => (
              <div key={a.id} className="flex justify-between border-b border-border pb-2">
                <span className="font-mono">{a.action}</span>
                <span className="text-ink-muted">{formatDate(a.createdAt, locale)}</span>
              </div>
            ))}
          </Card>
        )
      )}
    </div>
  );
}
