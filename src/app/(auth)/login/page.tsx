"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BrandMark } from "@/components/layout/public-chrome";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations("common.auth");
  const tNav = useTranslations("common.nav");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [totpCode, setTotpCode] = React.useState("");
  const [requires2fa, setRequires2fa] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (requires2fa) {
        const res = await fetch("/api/auth/2fa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "verify_login", code: totpCode }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setError(t("invalid2fa"));
          return;
        }
        router.push(data.data.redirectTo);
        router.refresh();
        return;
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(t("invalidCredentials"));
        return;
      }
      if (data.data.requires2fa) {
        setRequires2fa(true);
        return;
      }
      router.push(data.data.redirectTo);
      router.refresh();
    } catch {
      setError(t("invalidCredentials"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface-low flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <BrandMark />
          <LocaleSwitcher />
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-xl border border-border bg-surface p-7 shadow-card space-y-5"
        >
          <div>
            <h1 className="text-xl font-bold text-ink">{t("signInTitle")}</h1>
            <p className="mt-1 text-xs text-ink-muted">{t("signInSubtitle")}</p>
          </div>

          {!requires2fa ? (
            <>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-ink">{t("email")}</span>
                <Input
                  required
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-ink">{t("password")}</span>
                <Input
                  required
                  type="password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
            </>
          ) : (
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-ink">{t("totpCode")}</span>
              <p className="text-xs text-ink-muted">{t("totpHint")}</p>
              <Input
                required
                dir="ltr"
                maxLength={6}
                pattern="\d{6}"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
              />
            </label>
          )}

          {error ? (
            <div className="rounded border border-danger/30 bg-danger-container px-3 py-2 text-xs text-danger-foreground">
              {error}
            </div>
          ) : null}

          <Button type="submit" className="w-full" disabled={loading}>
            {requires2fa ? t("verify2faButton") : t("signInButton")}
          </Button>

          <div className="pt-2 border-t border-border flex items-center justify-between text-xs text-ink-muted">
            <Link href="/register" className="text-primary hover:underline">
              {t("registerTitle")}
            </Link>
            <Link href="/" className="hover:text-ink">
              {tNav("home")}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
