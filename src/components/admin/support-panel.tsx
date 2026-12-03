"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export function SupportPanel({
  tickets,
}: {
  tickets: Array<{ id: string; ticketNumber: string; subject: string; priority: string; status: string }>;
}) {
  const router = useRouter();
  const tCommon = useTranslations("common");
  const [replyById, setReplyById] = React.useState<Record<string, string>>({});

  async function reply(ticketId: string, status: string, isInternalNote = false) {
    const messageBody = replyById[ticketId]?.trim();
    await fetch("/api/admin/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId, status, messageBody, isInternalNote }),
    });
    setReplyById((p) => ({ ...p, [ticketId]: "" }));
    router.refresh();
  }

  if (tickets.length === 0) return <EmptyState title={tCommon("empty.noRecords")} />;

  return (
    <div className="space-y-4">
      {tickets.map((tk) => (
        <div key={tk.id} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-xs text-primary">{tk.ticketNumber}</span>
              <h3 className="font-semibold text-sm text-ink">{tk.subject}</h3>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge tone={statusTone(tk.priority)}>{tk.priority}</StatusBadge>
              <StatusBadge tone={statusTone(tk.status)}>{tCommon(`status.${tk.status}`)}</StatusBadge>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="Reply or internal note..."
              value={replyById[tk.id] || ""}
              onChange={(e) => setReplyById((p) => ({ ...p, [tk.id]: e.target.value }))}
              className="flex-1 min-w-[200px]"
            />
            <Select
              defaultValue={tk.status}
              onChange={(e) => reply(tk.id, e.target.value, false)}
              className="w-36"
            >
              <option value="open">{tCommon("status.open")}</option>
              <option value="in_progress">{tCommon("status.in_progress")}</option>
              <option value="waiting_client">{tCommon("status.waiting_client")}</option>
              <option value="resolved">{tCommon("status.resolved")}</option>
              <option value="closed">{tCommon("status.closed")}</option>
            </Select>
            <Button size="sm" onClick={() => reply(tk.id, "in_progress", false)}>Reply</Button>
            <Button size="sm" variant="secondary" onClick={() => reply(tk.id, tk.status, true)}>Internal Note</Button>
          </div>
        </div>
      ))}
    </div>
  );
}
