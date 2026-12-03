"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";

export function PortalSettingsPanel({
  initialName,
  initialLocale,
  twoFactorEnabled,
}: {
  initialName: string;
  initialLocale: "en" | "ar";
  twoFactorEnabled: boolean;
}) {
  const router = useRouter();
  const t = useTranslations("portal.settings");
  const tCommon = useTranslations("common");

  const [name, setName] = React.useState(initialName);
  const [preferredLocale, setPreferredLocale] = React.useState<"en" | "ar">(initialLocale);
  const [totpSetup, setTotpSetup] = React.useState<{ secret: string; otpauthUri: string } | null>(null);
  const [code, setCode] = React.useState("");
  const [recoveryCodes, setRecoveryCodes] = React.useState<string[]>([]);
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/portal/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, preferredLocale }),
    });
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: preferredLocale }),
    });
    setStatusMsg("Saved");
    router.refresh();
  }

  async function initTotp() {
    const res = await fetch("/api/auth/2fa");
    const json = await res.json();
    if (json.ok) {
      setTotpSetup({ secret: json.data.secret, otpauthUri: json.data.otpauthUri });
    }
  }

  async function enableTotp(e: React.FormEvent) {
    e.preventDefault();
    if (!totpSetup) return;
    const res = await fetch("/api/auth/2fa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "enable", secret: totpSetup.secret, code }),
    });
    const json = await res.json();
    if (json.ok) {
      setRecoveryCodes(json.data.recoveryCodes || []);
      setTotpSetup(null);
      router.refresh();
    } else {
      setStatusMsg(json.error?.message || "Invalid code");
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <form onSubmit={saveProfile} className="rounded-lg border border-border bg-surface p-6 shadow-card space-y-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-ink">{tCommon("auth.name")}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-ink">{t("language")}</span>
          <Select value={preferredLocale} onChange={(e) => setPreferredLocale(e.target.value as "en" | "ar")}>
            <option value="en">English (LTR)</option>
            <option value="ar">العربية (RTL)</option>
          </Select>
        </label>
        <Button type="submit">{tCommon("actions.save")}</Button>
      </form>

      <div className="rounded-lg border border-border bg-surface p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm text-ink">{t("twoFactor")}</h3>
          <StatusBadge tone={twoFactorEnabled ? "success" : "warning"}>
            {twoFactorEnabled ? "Enabled" : "Disabled"}
          </StatusBadge>
        </div>

        {!twoFactorEnabled && !totpSetup ? (
          <Button size="sm" variant="secondary" onClick={initTotp}>
            Setup 2FA Authenticator
          </Button>
        ) : null}

        {totpSetup ? (
          <form onSubmit={enableTotp} className="space-y-3">
            <div className="rounded bg-surface-low p-3 font-mono text-xs break-all">
              Secret: {totpSetup.secret}
            </div>
            <Input required maxLength={6} dir="ltr" placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value)} />
            <Button type="submit" size="sm">{tCommon("actions.verify")}</Button>
          </form>
        ) : null}

        {recoveryCodes.length > 0 ? (
          <div className="rounded border border-secondary bg-primary-container p-4 text-xs font-mono space-y-1">
            <div className="font-semibold">Save these recovery codes securely:</div>
            <div className="grid grid-cols-2 gap-1">{recoveryCodes.map((c) => <span key={c}>{c}</span>)}</div>
          </div>
        ) : null}

        {statusMsg ? <div className="text-xs text-primary">{statusMsg}</div> : null}
      </div>
    </div>
  );
}
