import { desc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { backupJobs, databaseResources, dbMetricSnapshots } from "@/db/schema";
import { MonitoringPanel } from "@/components/admin/monitoring-panel";

export const dynamic = "force-dynamic";

export default async function AdminMonitoringPage() {
  await requireAdminPage("infra.read");
  const t = await getTranslations("admin.monitoring");
  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [resources, snapshots, backups] = await Promise.all([
      tx.select().from(databaseResources),
      tx.select().from(dbMetricSnapshots).orderBy(desc(dbMetricSnapshots.recordedAt)).limit(30),
      tx.select().from(backupJobs).orderBy(desc(backupJobs.startedAt)).limit(30),
    ]);
    return { resources, snapshots, backups };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink">{t("title")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("subtitle")}</p>
      </div>
      <MonitoringPanel
        neonApiConfigured={Boolean(process.env.NEON_API_KEY)}
        externalBucketConfigured={Boolean(process.env.BACKUP_S3_ENDPOINT)}
        resources={data.resources}
        snapshots={data.snapshots}
        backups={data.backups}
      />
    </div>
  );
}
