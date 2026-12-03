import { desc } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { auditLogs, outboxJobs } from "@/db/schema";
import { formatDateTime } from "@/lib/i18n/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  await requireAdminPage("audit.read");
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("admin.nav");
  const tCommon = await getTranslations("common");

  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [logs, jobs] = await Promise.all([
      tx.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50),
      tx.select().from(outboxJobs).orderBy(desc(outboxJobs.createdAt)).limit(50),
    ]);
    return { logs, jobs };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("audit")}</h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Audit Logs ({data.logs.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {data.logs.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : data.logs.map((l) => (
              <div key={l.id} className="flex justify-between border-b border-border pb-2">
                <span className="font-mono font-semibold">{l.action}</span>
                <span className="text-ink-muted">{formatDateTime(l.createdAt, locale)}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Durable Outbox Jobs ({data.jobs.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {data.jobs.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : data.jobs.map((j) => (
              <div key={j.id} className="flex justify-between border-b border-border pb-2">
                <div>
                  <div className="font-mono font-semibold">{j.jobType}</div>
                  <div className="text-ink-muted">Attempts: {j.attempts}/{j.maxAttempts}</div>
                </div>
                <StatusBadge tone={statusTone(j.status)}>{j.status}</StatusBadge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
