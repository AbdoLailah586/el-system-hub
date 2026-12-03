import { desc, eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { deployments, domains, hostingResources, projects } from "@/db/schema";
import { requirePortalPage } from "@/lib/auth/page-guards";
import { formatDate, pickLocalized } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function PortalWebsitePage() {
  const { clientId } = await requirePortalPage();
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("portal.nav");
  const tCommon = await getTranslations("common");

  const data = await withTenantContext({ clientId }, async (tx) => {
    const [projRows, domRows, hostRows, depRows] = await Promise.all([
      tx.select().from(projects).where(eq(projects.clientId, clientId)),
      tx.select().from(domains).where(eq(domains.clientId, clientId)),
      tx.select().from(hostingResources).where(eq(hostingResources.clientId, clientId)),
      tx
        .select()
        .from(deployments)
        .where(eq(deployments.clientId, clientId))
        .orderBy(desc(deployments.deployedAt))
        .limit(10),
    ]);
    return { projects: projRows, domains: domRows, hosting: hostRows, deployments: depRows };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("website")}</h2>

      {data.projects.length === 0 ? (
        <EmptyState title={tCommon("empty.noRecords")} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.projects.map((p) => (
            <Card key={p.id} className="p-5 space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-base text-ink">
                  {pickLocalized(locale, p.nameEn, p.nameAr)}
                </h3>
                <StatusBadge tone={statusTone(p.status)}>{p.status}</StatusBadge>
              </div>
              <p className="text-xs text-ink-muted">
                {pickLocalized(locale, p.descriptionEn, p.descriptionAr)}
              </p>
              {p.prodUrl ? (
                <a
                  href={p.prodUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-mono text-xs text-primary hover:underline"
                >
                  {p.prodUrl}
                </a>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <h3 className="font-semibold text-sm text-ink">Domains & SSL</h3>
          {data.domains.length === 0 ? (
            <p className="text-xs text-ink-muted">{tCommon("empty.noRecords")}</p>
          ) : (
            data.domains.map((d) => (
              <div key={d.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
                <div>
                  <div className="font-mono font-semibold">{d.domainName}</div>
                  <div className="text-ink-muted">{formatDate(d.expiresAt, locale)}</div>
                </div>
                <StatusBadge tone={statusTone(d.sslStatus)}>SSL: {d.sslStatus}</StatusBadge>
              </div>
            ))
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-semibold text-sm text-ink">Hosting & Recent Deployments</h3>
          {data.hosting.map((h) => (
            <div key={h.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <span>{h.provider} — {h.planName}</span>
              <StatusBadge tone={statusTone(h.status)}>{h.status}</StatusBadge>
            </div>
          ))}
          {data.deployments.map((dep) => (
            <div key={dep.id} className="flex items-center justify-between text-xs text-ink-muted">
              <span className="font-mono">{dep.environment} ({dep.branch})</span>
              <StatusBadge tone={statusTone(dep.status)}>{dep.status}</StatusBadge>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
