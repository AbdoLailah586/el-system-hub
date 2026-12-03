"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ui/badge";

export function PortalIntegrationsPanel({
  integrations,
}: {
  integrations: Array<{ id: string; provider: string; status: string; accountIdentifier: string | null; lastError: string | null }>;
}) {
  const router = useRouter();
  const t = useTranslations("portal.integrations");
  const tCommon = useTranslations("common");

  const [provider, setProvider] = React.useState("whatsapp_cloud");
  const [accountIdentifier, setAccountIdentifier] = React.useState("");
  const [secretPlaintext, setSecretPlaintext] = React.useState("");
  const [msg, setMsg] = React.useState<string | null>(null);

  async function submitSetup(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/portal/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, accountIdentifier, secretPlaintext: secretPlaintext || undefined }),
    });
    const json = await res.json();
    setMsg(json.ok ? json.data.verification.message : json.error?.message);
    setSecretPlaintext("");
    router.refresh();
  }

  const providers = [
    "whatsapp_cloud",
    "meta_graph",
    "google_analytics",
    "google_search_console",
    "google_merchant",
  ];

  return (
    <div className="space-y-6">
      <form onSubmit={submitSetup} className="rounded-lg border border-border bg-surface p-5 shadow-card grid grid-cols-1 sm:grid-cols-4 gap-3">
        <Select value={provider} onChange={(e) => setProvider(e.target.value)}>
          <option value="whatsapp_cloud">WhatsApp Business Cloud API</option>
          <option value="meta_graph">Meta Business / Instagram</option>
          <option value="google_analytics">Google Analytics 4</option>
          <option value="google_search_console">Google Search Console</option>
          <option value="google_merchant">Google Merchant Center</option>
        </Select>
        <Input required placeholder="Business / Property ID" dir="ltr" value={accountIdentifier} onChange={(e) => setAccountIdentifier(e.target.value)} />
        <Input type="password" placeholder="Access Token (encrypted at rest)" dir="ltr" value={secretPlaintext} onChange={(e) => setSecretPlaintext(e.target.value)} />
        <Button type="submit">{t("setupGuide")}</Button>
        {msg ? <div className="sm:col-span-4 text-xs text-primary font-mono">{msg}</div> : null}
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {providers.map((p) => {
          const rec = integrations.find((i) => i.provider === p);
          const status = rec?.status ?? "not_configured";
          return (
            <div key={p} className="rounded-lg border border-border bg-surface p-5 shadow-card flex items-center justify-between gap-3">
              <div>
                <div className="font-mono font-semibold text-sm text-ink">{p}</div>
                <div className="text-xs text-ink-muted mt-0.5">{rec?.accountIdentifier || "—"}</div>
                {rec?.lastError ? <div className="text-[11px] text-ink-muted mt-1">{rec.lastError}</div> : null}
              </div>
              <StatusBadge tone={statusTone(status)}>{tCommon(`status.${status}`)}</StatusBadge>
            </div>
          );
        })}
      </div>
    </div>
  );
}
