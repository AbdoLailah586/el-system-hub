"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { pickLocalized } from "@/lib/i18n/format";

export function IntegrationsPanel({
  clients,
  integrations,
  rules,
  paymentAdapters,
}: {
  clients: Array<{ id: string; brandName: string }>;
  integrations: Array<{ id: string; clientId: string; provider: string; status: string; accountIdentifier: string | null; lastError: string | null }>;
  rules: Array<{ id: string; clientId: string; eventKey: string; recipientType: string; isEnabled: boolean }>;
  paymentAdapters: Array<{ provider: string; displayNameEn: string; displayNameAr: string; supportedCurrencies: string[]; configuredInEnv: boolean }>;
}) {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const tCommon = useTranslations("common");

  const [clientId, setClientId] = React.useState(clients[0]?.id ?? "");
  const [provider, setProvider] = React.useState("whatsapp_cloud");
  const [accountIdentifier, setAccountIdentifier] = React.useState("");
  const [secretPlaintext, setSecretPlaintext] = React.useState("");
  const [feedback, setFeedback] = React.useState<string | null>(null);

  async function submitIntegration(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    setFeedback(null);
    const res = await fetch("/api/admin/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsert_integration",
        clientId,
        provider,
        accountIdentifier,
        secretPlaintext: secretPlaintext || undefined,
      }),
    });
    const json = await res.json();
    setFeedback(
      json.ok
        ? `Status: ${json.data.integration.status} (${json.data.verification.message})`
        : json.error?.message
    );
    setSecretPlaintext("");
    router.refresh();
  }

  async function toggleRule(eventKey: string, recipientType: string, isEnabled: boolean) {
    if (!clientId) return;
    await fetch("/api/admin/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_notification_rule",
        clientId,
        eventKey,
        recipientType,
        isEnabled,
      }),
    });
    router.refresh();
  }

  const defaultEvents = [
    { eventKey: "order.new", recipientType: "merchant" },
    { eventKey: "order.confirmed", recipientType: "customer" },
    { eventKey: "payment.received", recipientType: "customer" },
    { eventKey: "order.ready", recipientType: "customer" },
    { eventKey: "order.shipped", recipientType: "customer" },
    { eventKey: "inventory.low_stock", recipientType: "merchant" },
    { eventKey: "payment.failed", recipientType: "merchant" },
    { eventKey: "order.review_request", recipientType: "customer" },
  ];

  return (
    <div className="space-y-6">
      <form onSubmit={submitIntegration} className="rounded-lg border border-border bg-surface p-5 shadow-card grid grid-cols-1 sm:grid-cols-4 gap-3">
        <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="">Select Client</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.brandName}</option>)}
        </Select>
        <Select value={provider} onChange={(e) => setProvider(e.target.value)}>
          <option value="whatsapp_cloud">WhatsApp Cloud API</option>
          <option value="meta_graph">Meta Graph / Commerce</option>
          <option value="google_analytics">Google Analytics 4</option>
          <option value="google_search_console">Google Search Console</option>
          <option value="google_merchant">Google Merchant Center</option>
          <option value="github">GitHub Repository</option>
          <option value="vercel">Vercel Project</option>
        </Select>
        <Input placeholder="Account / Repo / ID" dir="ltr" value={accountIdentifier} onChange={(e) => setAccountIdentifier(e.target.value)} />
        <div className="flex gap-2">
          <Input type="password" placeholder="API Token (encrypted)" dir="ltr" value={secretPlaintext} onChange={(e) => setSecretPlaintext(e.target.value)} />
          <Button type="submit" disabled={!clientId}>{tCommon("actions.verify")}</Button>
        </div>
        {feedback ? <div className="sm:col-span-4 text-xs font-mono text-primary">{feedback}</div> : null}
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">WhatsApp Event Notification Matrix</h3>
          {defaultEvents.map((ev) => {
            const match = rules.find(
              (r) => r.clientId === clientId && r.eventKey === ev.eventKey && r.recipientType === ev.recipientType
            );
            const enabled = match?.isEnabled ?? false;
            return (
              <div key={`${ev.eventKey}:${ev.recipientType}`} className="flex items-center justify-between border-b border-border pb-2 text-xs">
                <div>
                  <span className="font-mono font-semibold">{ev.eventKey}</span>{" "}
                  <span className="text-ink-muted">→ {ev.recipientType}</span>
                </div>
                <Button
                  size="sm"
                  variant={enabled ? "primary" : "secondary"}
                  disabled={!clientId}
                  onClick={() => toggleRule(ev.eventKey, ev.recipientType, !enabled)}
                >
                  {enabled ? "Enabled" : "Disabled"}
                </Button>
              </div>
            );
          })}
        </div>

        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">Payment Gateway Adapters (EGP Primary)</h3>
          {paymentAdapters.map((pa) => (
            <div key={pa.provider} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <div>
                <div className="font-semibold">{pickLocalized(locale, pa.displayNameEn, pa.displayNameAr)}</div>
                <div className="font-mono text-ink-muted">{pa.supportedCurrencies.join(", ")}</div>
              </div>
              <StatusBadge tone={pa.configuredInEnv ? "success" : "warning"}>
                {pa.configuredInEnv ? tCommon("status.connected") : tCommon("status.awaiting_credentials")}
              </StatusBadge>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
        <h3 className="text-sm font-semibold text-ink">Registered Integration Records ({integrations.length})</h3>
        {integrations.map((intg) => (
          <div key={intg.id} className="flex flex-wrap items-center justify-between border-b border-border pb-2 text-xs gap-2">
            <div>
              <span className="font-mono font-semibold">{intg.provider}</span> • {intg.accountIdentifier || "—"}
              {intg.lastError ? <div className="text-ink-muted">{intg.lastError}</div> : null}
            </div>
            <StatusBadge tone={statusTone(intg.status)}>{tCommon(`status.${intg.status}`)}</StatusBadge>
          </div>
        ))}
      </div>
    </div>
  );
}
