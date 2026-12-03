import { and, eq, lte } from "drizzle-orm";
import { withTenantContext } from "@/db";
import { auditLogs, notifications, outboxJobs } from "@/db/schema";

export async function recordAuditLog(params: {
  actorUserId?: string | null;
  clientId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  await withTenantContext({ bypassRls: true }, async (tx) => {
    await tx.insert(auditLogs).values({
      actorUserId: params.actorUserId ?? null,
      clientId: params.clientId ?? null,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId ?? null,
      metadata: params.metadata ?? {},
      ipAddress: params.ipAddress ?? null,
    });
  });
}

export async function createNotification(params: {
  userId?: string | null;
  clientId?: string | null;
  audience: "admin" | "client";
  severity?: "info" | "success" | "warning" | "critical";
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  linkUrl?: string | null;
}): Promise<void> {
  await withTenantContext({ bypassRls: true }, async (tx) => {
    await tx.insert(notifications).values({
      userId: params.userId ?? null,
      clientId: params.clientId ?? null,
      audience: params.audience,
      severity: params.severity ?? "info",
      titleEn: params.titleEn,
      titleAr: params.titleAr,
      bodyEn: params.bodyEn,
      bodyAr: params.bodyAr,
      linkUrl: params.linkUrl ?? null,
    });
  });
}

export async function enqueueOutboxJob(params: {
  jobType: string;
  clientId?: string | null;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
  maxAttempts?: number;
}): Promise<string> {
  return withTenantContext({ bypassRls: true }, async (tx) => {
    if (params.idempotencyKey) {
      const [existing] = await tx
        .select({ id: outboxJobs.id })
        .from(outboxJobs)
        .where(eq(outboxJobs.idempotencyKey, params.idempotencyKey))
        .limit(1);
      if (existing) return existing.id;
    }

    const [inserted] = await tx
      .insert(outboxJobs)
      .values({
        jobType: params.jobType,
        clientId: params.clientId ?? null,
        payload: params.payload,
        idempotencyKey: params.idempotencyKey ?? null,
        maxAttempts: params.maxAttempts ?? 5,
      })
      .returning({ id: outboxJobs.id });

    return inserted.id;
  });
}

export type OutboxHandler = (job: {
  id: string;
  jobType: string;
  clientId: string | null;
  payload: Record<string, unknown>;
}) => Promise<void>;

export async function processDueOutboxJobs(
  handlers: Record<string, OutboxHandler>,
  limit = 20
): Promise<{ processed: number; completed: number; failed: number }> {
  const now = new Date();
  let completed = 0;
  let failed = 0;

  const dueJobs = await withTenantContext({ bypassRls: true }, async (tx) => {
    return tx
      .select()
      .from(outboxJobs)
      .where(and(eq(outboxJobs.status, "pending"), lte(outboxJobs.nextRunAt, now)))
      .limit(limit);
  });

  for (const job of dueJobs) {
    const handler = handlers[job.jobType];
    if (!handler) {
      await withTenantContext({ bypassRls: true }, async (tx) => {
        await tx
          .update(outboxJobs)
          .set({
            status: "dead_letter",
            lastError: `No handler registered for jobType=${job.jobType}`,
            updatedAt: new Date(),
          })
          .where(eq(outboxJobs.id, job.id));
      });
      failed += 1;
      continue;
    }

    try {
      await withTenantContext({ bypassRls: true }, async (tx) => {
        await tx
          .update(outboxJobs)
          .set({ status: "processing", updatedAt: new Date() })
          .where(eq(outboxJobs.id, job.id));
      });

      await handler({
        id: job.id,
        jobType: job.jobType,
        clientId: job.clientId,
        payload: job.payload,
      });

      await withTenantContext({ bypassRls: true }, async (tx) => {
        await tx
          .update(outboxJobs)
          .set({
            status: "completed",
            attempts: job.attempts + 1,
            lastError: null,
            updatedAt: new Date(),
          })
          .where(eq(outboxJobs.id, job.id));
      });
      completed += 1;
    } catch (err) {
      const nextAttempts = job.attempts + 1;
      const isDead = nextAttempts >= job.maxAttempts;
      const backoffMs = Math.min(60 * 60 * 1000, 15_000 * Math.pow(2, nextAttempts));
      await withTenantContext({ bypassRls: true }, async (tx) => {
        await tx
          .update(outboxJobs)
          .set({
            status: isDead ? "dead_letter" : "pending",
            attempts: nextAttempts,
            nextRunAt: new Date(Date.now() + backoffMs),
            lastError: err instanceof Error ? err.message : "Unknown outbox error",
            updatedAt: new Date(),
          })
          .where(eq(outboxJobs.id, job.id));
      });
      failed += 1;
    }
  }

  return { processed: dueJobs.length, completed, failed };
}
