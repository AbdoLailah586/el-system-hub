import { lt } from "drizzle-orm";
import { withTenantContext } from "@/db";
import { databaseResources, domains } from "@/db/schema";
import { jsonError, jsonOk } from "@/lib/http";
import { createNotification, processDueOutboxJobs } from "@/lib/outbox";
import {
  collectDatabaseTelemetry,
  runEncryptedDatabaseBackup,
} from "@/modules/monitoring/engine";

export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return jsonError(401, "UNAUTHORIZED", "Invalid cron bearer token.");
  }

  const telemetryResults: unknown[] = [];
  const backupResults: unknown[] = [];

  const resources = await withTenantContext({ bypassRls: true }, (tx) =>
    tx.select().from(databaseResources)
  );

  for (const res of resources) {
    const telemetry = await collectDatabaseTelemetry(res.id);
    telemetryResults.push({ id: res.id, status: telemetry.snapshot.availabilityStatus });

    const isSunday = new Date().getUTCDay() === 0;
    const backup = await runEncryptedDatabaseBackup({
      databaseResourceId: res.id,
      scheduleType: isSunday ? "weekly" : "daily",
      retentionDays: isSunday ? 90 : 30,
    });
    backupResults.push(backup);
  }

  // Domain expiration alerts (within 30 days)
  const thirtyDaysOut = new Date(Date.now() + 30 * 86_400_000);
  const expiringDomains = await withTenantContext({ bypassRls: true }, (tx) =>
    tx.select().from(domains).where(lt(domains.expiresAt, thirtyDaysOut))
  );

  for (const dom of expiringDomains) {
    await createNotification({
      clientId: dom.clientId,
      audience: "admin",
      severity: "warning",
      titleEn: `Domain expiring soon: ${dom.domainName}`,
      titleAr: `نطاق قارب على الانتهاء: ${dom.domainName}`,
      bodyEn: `Registrar: ${dom.registrar}. Expires ${dom.expiresAt.toISOString().slice(0, 10)}.`,
      bodyAr: `المسجل: ${dom.registrar}. ينتهي في ${dom.expiresAt.toISOString().slice(0, 10)}.`,
      linkUrl: "/admin/infrastructure",
    });
  }

  const outbox = await processDueOutboxJobs({
    "lead.new_notification": async () => {},
    "whatsapp.order_event": async () => {},
  });

  return jsonOk({
    telemetryCount: telemetryResults.length,
    backupsCount: backupResults.length,
    expiringDomainsAlerted: expiringDomains.length,
    outbox,
  });
}
