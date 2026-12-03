"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export function PortalSupportPanel({
  tickets,
  messages,
}: {
  tickets: Array<{ id: string; ticketNumber: string; subject: string; priority: string; status: string }>;
  messages: Array<{ id: string; ticketId: string; body: string }>;
}) {
  const router = useRouter();
  const tCommon = useTranslations("common");
  const [subject, setSubject] = React.useState("");
  const [priority, setPriority] = React.useState("medium");
  const [body, setBody] = React.useState("");

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/portal/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, priority, body }),
    });
    if (res.ok) {
      setSubject("");
      setBody("");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onCreate} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input required placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="sm:col-span-2" />
          <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>
        </div>
        <Textarea required placeholder="Describe your request..." value={body} onChange={(e) => setBody(e.target.value)} />
        <Button type="submit">{tCommon("actions.submit")}</Button>
      </form>

      {tickets.length === 0 ? (
        <EmptyState title={tCommon("empty.noRecords")} />
      ) : (
        <div className="space-y-3">
          {tickets.map((tk) => (
            <div key={tk.id} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs text-primary">{tk.ticketNumber}</span>
                  <h3 className="font-semibold text-sm text-ink">{tk.subject}</h3>
                </div>
                <StatusBadge tone={statusTone(tk.status)}>{tCommon(`status.${tk.status}`)}</StatusBadge>
              </div>
              <div className="space-y-1 pt-2 border-t border-border">
                {messages
                  .filter((m) => m.ticketId === tk.id)
                  .map((m) => (
                    <p key={m.id} className="text-xs text-ink-muted">{m.body}</p>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
