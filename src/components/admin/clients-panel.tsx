"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { pickLocalized } from "@/lib/i18n/format";

export interface ClientRow {
  id: string;
  code: string;
  businessNameEn: string;
  businessNameAr: string;
  brandName: string;
  industry: string;
  ownerName: string;
  email: string;
  phone: string;
  defaultCurrency: string;
  status: string;
}

export function ClientsPanel({ initialClients }: { initialClients: ClientRow[] }) {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const t = useTranslations("admin.clients");
  const tCommon = useTranslations("common");

  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [showCreate, setShowCreate] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [businessNameEn, setBusinessNameEn] = React.useState("");
  const [businessNameAr, setBusinessNameAr] = React.useState("");
  const [brandName, setBrandName] = React.useState("");
  const [industry, setIndustry] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [defaultCurrency, setDefaultCurrency] = React.useState("EGP");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const filtered = initialClients.filter((c) => {
    const matchesQuery =
      !query ||
      c.brandName.toLowerCase().includes(query.toLowerCase()) ||
      c.code.toLowerCase().includes(query.toLowerCase()) ||
      c.email.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === "all" || c.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          businessNameEn,
          businessNameAr,
          brandName,
          industry,
          ownerName,
          email,
          phone,
          defaultCurrency,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data?.error?.message || "Failed to create client.");
        return;
      }
      setShowCreate(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id: string, status: string) {
    await fetch(`/api/admin/clients/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            placeholder={tCommon("actions.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-60"
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-44"
          >
            <option value="all">{tCommon("actions.filter")}</option>
            <option value="onboarding">{tCommon("status.onboarding")}</option>
            <option value="active">{tCommon("status.active")}</option>
            <option value="suspended">{tCommon("status.suspended")}</option>
            <option value="archived">{tCommon("status.archived")}</option>
          </Select>
        </div>

        <Button onClick={() => setShowCreate((v) => !v)}>{t("createClient")}</Button>
      </div>

      {showCreate ? (
        <form
          onSubmit={handleCreate}
          className="rounded-lg border border-border bg-surface p-5 shadow-card grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <Input required placeholder={t("code")} value={code} onChange={(e) => setCode(e.target.value)} />
          <Input required placeholder={t("businessNameEn")} value={businessNameEn} onChange={(e) => setBusinessNameEn(e.target.value)} />
          <Input required placeholder={t("businessNameAr")} value={businessNameAr} onChange={(e) => setBusinessNameAr(e.target.value)} />
          <Input required placeholder={t("brandName")} value={brandName} onChange={(e) => setBrandName(e.target.value)} />
          <Input required placeholder={t("industry")} value={industry} onChange={(e) => setIndustry(e.target.value)} />
          <Input required placeholder={t("ownerName")} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
          <Input required type="email" dir="ltr" placeholder="owner@brand.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input required dir="ltr" placeholder="+20..." value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Select value={defaultCurrency} onChange={(e) => setDefaultCurrency(e.target.value)}>
            <option value="EGP">EGP</option>
            <option value="SAR">SAR</option>
            <option value="AED">AED</option>
            <option value="USD">USD</option>
          </Select>
          {error ? <div className="sm:col-span-3 text-xs text-danger">{error}</div> : null}
          <div className="sm:col-span-3 flex gap-2">
            <Button type="submit" disabled={busy}>{tCommon("actions.create")}</Button>
            <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
              {tCommon("actions.cancel")}
            </Button>
          </div>
        </form>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState title={tCommon("empty.noRecords")} />
      ) : (
        <div className="rounded-lg border border-border bg-surface shadow-card overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-border bg-surface-low text-ink-muted">
              <tr>
                <th className="p-3 text-start font-medium">{t("code")}</th>
                <th className="p-3 text-start font-medium">{t("brandName")}</th>
                <th className="p-3 text-start font-medium">{t("industry")}</th>
                <th className="p-3 text-start font-medium">{t("ownerName")}</th>
                <th className="p-3 text-start font-medium">Currency</th>
                <th className="p-3 text-start font-medium">Status</th>
                <th className="p-3 text-end font-medium">{tCommon("actions.viewDetails")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-surface-low/60">
                  <td className="p-3 font-mono text-ink">{c.code}</td>
                  <td className="p-3">
                    <div className="font-semibold text-ink">{c.brandName}</div>
                    <div className="text-ink-muted">
                      {pickLocalized(locale, c.businessNameEn, c.businessNameAr)}
                    </div>
                  </td>
                  <td className="p-3 text-ink-muted">{c.industry}</td>
                  <td className="p-3 text-ink">{c.ownerName}</td>
                  <td className="p-3 font-mono">{c.defaultCurrency}</td>
                  <td className="p-3">
                    <StatusBadge tone={statusTone(c.status)}>
                      {tCommon(`status.${c.status}`)}
                    </StatusBadge>
                  </td>
                  <td className="p-3 text-end space-x-2 rtl:space-x-reverse whitespace-nowrap">
                    <Link href={`/admin/clients/${c.id}`}>
                      <Button variant="secondary" size="sm">360°</Button>
                    </Link>
                    {c.status !== "active" ? (
                      <Button size="sm" variant="subtle" onClick={() => changeStatus(c.id, "active")}>
                        {tCommon("status.active")}
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => changeStatus(c.id, "suspended")}>
                        {tCommon("status.suspended")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
