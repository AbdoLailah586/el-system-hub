"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { BrandMark } from "@/components/layout/public-chrome";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function RegisterPage() {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const t = useTranslations("common.auth");
  const tPublic = useTranslations("public.contact");

  const [name, setName] = React.useState("");
  const [businessName, setBusinessName] = React.useState("");
  const [industry, setIndustry] = React.useState("Retail");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          businessName,
          industry,
          phone,
          email,
          password,
          preferredLocale: locale,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data?.error?.message || "Registration failed.");
        return;
      }
      router.push(data.data.redirectTo);
      router.refresh();
    } catch {
      setError("Network error.");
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
          className="rounded-xl border border-border bg-surface p-7 shadow-card space-y-4"
        >
          <div>
            <h1 className="text-xl font-bold text-ink">{t("registerTitle")}</h1>
            <p className="mt-1 text-xs text-ink-muted">{t("registerSubtitle")}</p>
          </div>

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-ink">{t("name")}</span>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-ink">{tPublic("businessName")}</span>
            <Input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-ink">{tPublic("industry")}</span>
            <Input required value={industry} onChange={(e) => setIndustry(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-ink">{t("phone")}</span>
            <Input required dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-ink">{t("email")}</span>
            <Input required type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-ink">{t("password")}</span>
            <Input required minLength={10} type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>

          {error ? (
            <div className="rounded border border-danger/30 bg-danger-container px-3 py-2 text-xs text-danger-foreground">
              {error}
            </div>
          ) : null}

          <Button type="submit" className="w-full" disabled={loading}>
            {t("registerTitle")}
          </Button>

          <div className="text-center text-xs text-ink-muted">
            <Link href="/login" className="text-primary hover:underline">
              {t("signInButton")}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
