import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import {
  backupJobs,
  databaseResources,
  dbMetricSnapshots,
  dbMonitoringConfigs,
} from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import {
  collectDatabaseTelemetry,
  runEncryptedDatabaseBackup,
  verifyBackupRestoreIntegrity,
} from "@/modules/monitoring/engine";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("collect_telemetry"),
    databaseResourceId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("run_backup"),
    databaseResourceId: z.string().uuid(),
    scheduleType: z.enum(["daily", "weekly", "manual"]).default("manual"),
    retentionDays: z.number().int().min(7).max(365).default(30),
  }),
  z.object({
    action: z.literal("verify_restore"),
    backupJobId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("update_thresholds"),
    configId: z.string().uuid(),
    storageQuotaBytes: z.number().int().positive().optional(),
    computeHoursQuota: z.number().int().positive().optional(),
    monthlyBudgetMinor: z.number().int().min(0).optional(),
    alertThreshold50: z.boolean().optional(),
    alertThreshold70: z.boolean().optional(),
    alertThreshold85: z.boolean().optional(),
    alertThreshold95: z.boolean().optional(),
  }),
]);

export async function GET() {
  try {
    await requireAdmin("infra.read");
    const data = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [resources, configs, snapshots, backups] = await Promise.all([
        tx.select().from(databaseResources),
        tx.select().from(dbMonitoringConfigs),
        tx.select().from(dbMetricSnapshots).orderBy(desc(dbMetricSnapshots.recordedAt)).limit(40),
        tx.select().from(backupJobs).orderBy(desc(backupJobs.startedAt)).limit(40),
      ]);
      return {
        resources,
        configs,
        snapshots,
        backups,
        neonApiConfigured: Boolean(process.env.NEON_API_KEY),
        externalBackupBucketConfigured: Boolean(process.env.BACKUP_S3_ENDPOINT),
      };
    });
    return jsonOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("infra.write");
    const body = actionSchema.parse(await req.json());

    if (body.action === "collect_telemetry") {
      const result = await collectDatabaseTelemetry(body.databaseResourceId);
      return jsonOk(result);
    }

    if (body.action === "run_backup") {
      const result = await runEncryptedDatabaseBackup({
        databaseResourceId: body.databaseResourceId,
        scheduleType: body.scheduleType,
        retentionDays: body.retentionDays,
        actorUserId: admin.userId,
      });
      return jsonOk(result, 201);
    }

    if (body.action === "verify_restore") {
      const result = await verifyBackupRestoreIntegrity(body.backupJobId);
      return jsonOk(result);
    }

    const updated = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [row] = await tx
        .update(dbMonitoringConfigs)
        .set({
          ...(body.storageQuotaBytes ? { storageQuotaBytes: body.storageQuotaBytes } : {}),
          ...(body.computeHoursQuota ? { computeHoursQuota: body.computeHoursQuota } : {}),
          ...(body.monthlyBudgetMinor !== undefined
            ? { monthlyBudgetMinor: body.monthlyBudgetMinor }
            : {}),
          ...(body.alertThreshold50 !== undefined ? { alertThreshold50: body.alertThreshold50 } : {}),
          ...(body.alertThreshold70 !== undefined ? { alertThreshold70: body.alertThreshold70 } : {}),
          ...(body.alertThreshold85 !== undefined ? { alertThreshold85: body.alertThreshold85 } : {}),
          ...(body.alertThreshold95 !== undefined ? { alertThreshold95: body.alertThreshold95 } : {}),
          updatedAt: new Date(),
        })
        .where(eq(dbMonitoringConfigs.id, body.configId))
        .returning();
      return row;
    });

    return jsonOk({ config: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
