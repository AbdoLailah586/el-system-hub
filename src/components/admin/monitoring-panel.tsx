"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { formatBytes, formatDateTime } from "@/lib/i18n/format";

export function MonitoringPanel({
  neonApiConfigured,
  externalBucketConfigured,
  resources,
  snapshots,
  backups,
}: {
  neonApiConfigured: boolean;
  externalBucketConfigured: boolean;
  resources: Array<{ id: string; identifier: string; provider: string; status: string }>;
  snapshots: Array<{
    id: string;
    databaseResourceId: string;
    source: string;
    availabilityStatus: string;
    storageUsedBytes: number | null;
    computeSecondsUsed: number | null;
    activeConnections: number | null;
    highestThresholdTriggered: number | null;
    recordedAt: string | Date;
  }>;
  backups: Array<{
    id: string;
    objectKey: string;
    scheduleType: string;
    storageTarget: string;
    checksumSha256: string | null;
    sizeBytes: number | null;
    status: string;
    startedAt: string | Date;
  }>;
}) {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const t = useTranslations("admin.monitoring");
  const tCommon = useTranslations("common");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);

  async function collectTelemetry(databaseResourceId: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/monitoring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "collect_telemetry", databaseResourceId }),
      });
      const json = await res.json();
      setMessage(
        json.ok
          ? `Telemetry snapshot recorded: ${json.data.snapshot.availabilityStatus}`
          : json.error?.message
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function runBackup(databaseResourceId: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/monitoring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run_backup", databaseResourceId, scheduleType: "manual" }),
      });
      const json = await res.json();
      setMessage(
        json.ok
          ? `Encrypted backup verified (${json.data.objectKey})`
          : json.error?.message
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function verifyRestore(backupJobId: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/monitoring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_restore", backupJobId }),
      });
      const json = await res.json();
      setMessage(
        json.ok
          ? `Restore verification passed: ${JSON.stringify(json.data.recordCounts)}`
          : json.error?.message
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {!neonApiConfigured ? (
        <div className="rounded-lg border border-warning/40 bg-warning-container p-4 text-xs text-warning-foreground">
          {t("noNeonKey")}
        </div>
      ) : null}

      <div className="rounded-lg border border-border bg-surface p-4 text-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-semibold text-ink">{t("thresholds")}:</span>{" "}
          <span className="font-mono text-ink-muted">50% • 70% • 85% • 95%</span>
        </div>
        <StatusBadge tone={externalBucketConfigured ? "success" : "warning"}>
          {externalBucketConfigured ? "External S3/R2 Configured" : "Local Encrypted Backup Fallback (Set BACKUP_S3_ENDPOINT for off-host)"}
        </StatusBadge>
      </div>

      {message ? (
        <div className="rounded-lg border border-secondary bg-primary-container px-4 py-3 text-xs text-primary-on-container font-mono">
          {message}
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {resources.map((res) => (
          <div key={res.id} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono font-semibold text-sm text-ink">{res.identifier}</div>
                <div className="text-xs text-ink-muted">{res.provider}</div>
              </div>
              <StatusBadge tone={statusTone(res.status)}>{res.status}</StatusBadge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => collectTelemetry(res.id)}>
                {t("runTelemetry")}
              </Button>
              <Button size="sm" disabled={busy} onClick={() => runBackup(res.id)}>
                {t("triggerBackup")}
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-surface shadow-card overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-border bg-surface-low text-ink-muted">
            <tr>
              <th className="p-3 text-start">Source</th>
              <th className="p-3 text-start">Availability</th>
              <th className="p-3 text-start">{t("storage")}</th>
              <th className="p-3 text-start">{t("compute")}</th>
              <th className="p-3 text-start">Recorded</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {snapshots.map((s) => (
              <tr key={s.id}>
                <td className="p-3 font-mono">{s.source}</td>
                <td className="p-3">
                  <StatusBadge tone={statusTone(s.availabilityStatus)}>
                    {tCommon(`status.${s.availabilityStatus}`)}
                  </StatusBadge>
                </td>
                <td className="p-3 font-mono">{formatBytes(s.storageUsedBytes, locale)}</td>
                <td className="p-3 font-mono">{s.computeSecondsUsed ?? "—"} s</td>
                <td className="p-3">{formatDateTime(s.recordedAt, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-border bg-surface shadow-card overflow-x-auto">
        <div className="p-4 border-b border-border font-semibold text-sm text-ink">{t("backupHistory")}</div>
        <table className="w-full text-start text-xs">
          <thead className="border-b border-border bg-surface-low text-ink-muted">
            <tr>
              <th className="p-3 text-start">Object Key</th>
              <th className="p-3 text-start">Schedule</th>
              <th className="p-3 text-start">Target</th>
              <th className="p-3 text-start">Size</th>
              <th className="p-3 text-start">Status</th>
              <th className="p-3 text-end">Verify</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {backups.map((b) => (
              <tr key={b.id}>
                <td className="p-3 font-mono">{b.objectKey}</td>
                <td className="p-3">{b.scheduleType}</td>
                <td className="p-3 font-mono">{b.storageTarget}</td>
                <td className="p-3 font-mono">{formatBytes(b.sizeBytes, locale)}</td>
                <td className="p-3"><StatusBadge tone={statusTone(b.status)}>{b.status}</StatusBadge></td>
                <td className="p-3 text-end">
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => verifyRestore(b.id)}>
                    {t("verifyRestore")}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
