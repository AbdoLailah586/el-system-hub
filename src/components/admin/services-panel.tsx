"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";

export function ServicesPanel({
  categories,
  services,
}: {
  categories: Array<{ id: string; nameEn: string; nameAr: string }>;
  services: Array<{
    id: string;
    slug: string;
    nameEn: string;
    nameAr: string;
    baseMonthlyPriceMinor: number;
    currency: string;
    isPublic: boolean;
    isActive: boolean;
  }>;
}) {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const tCommon = useTranslations("common");

  const [categoryId, setCategoryId] = React.useState(categories[0]?.id ?? "");
  const [slug, setSlug] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [nameAr, setNameAr] = React.useState("");
  const [summaryEn, setSummaryEn] = React.useState("");
  const [summaryAr, setSummaryAr] = React.useState("");
  const [priceMajor, setPriceMajor] = React.useState("0");
  const [currency, setCurrency] = React.useState("EGP");
  const [error, setError] = React.useState<string | null>(null);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId,
        slug,
        nameEn,
        nameAr,
        summaryEn,
        summaryAr,
        descriptionEn: summaryEn,
        descriptionAr: summaryAr,
        baseMonthlyPriceMinor: Math.round(Number(priceMajor || "0") * 100),
        currency,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setError(data?.error?.message || "Failed to create service.");
      return;
    }
    setSlug("");
    setNameEn("");
    setNameAr("");
    router.refresh();
  }

  async function toggleActive(id: string, isActive: boolean) {
    await fetch("/api/admin/services", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: !isActive }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onCreate} className="rounded-lg border border-border bg-surface p-5 shadow-card grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{pickLocalized(locale, c.nameEn, c.nameAr)}</option>
          ))}
        </Select>
        <Input required placeholder="slug-example" dir="ltr" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <div className="flex gap-2">
          <Input type="number" min="0" dir="ltr" placeholder="Price" value={priceMajor} onChange={(e) => setPriceMajor(e.target.value)} />
          <Select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-28">
            <option value="EGP">EGP</option>
            <option value="SAR">SAR</option>
            <option value="AED">AED</option>
            <option value="USD">USD</option>
          </Select>
        </div>
        <Input required placeholder="Service Name (EN)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        <Input required placeholder="اسم الخدمة (AR)" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        <Button type="submit">{tCommon("actions.create")}</Button>
        <Textarea required placeholder="Summary (EN)" value={summaryEn} onChange={(e) => setSummaryEn(e.target.value)} className="sm:col-span-1" />
        <Textarea required placeholder="ملخص الخدمة (AR)" value={summaryAr} onChange={(e) => setSummaryAr(e.target.value)} className="sm:col-span-2" />
        {error ? <div className="sm:col-span-3 text-xs text-danger">{error}</div> : null}
      </form>

      <div className="rounded-lg border border-border bg-surface shadow-card overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-border bg-surface-low text-ink-muted">
            <tr>
              <th className="p-3 text-start">Slug</th>
              <th className="p-3 text-start">Service</th>
              <th className="p-3 text-start">Base Price</th>
              <th className="p-3 text-start">Status</th>
              <th className="p-3 text-end">Toggle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {services.map((s) => (
              <tr key={s.id}>
                <td className="p-3 font-mono">{s.slug}</td>
                <td className="p-3 font-semibold">{pickLocalized(locale, s.nameEn, s.nameAr)}</td>
                <td className="p-3 font-mono">
                  {formatMoneyMinor(s.baseMonthlyPriceMinor, s.currency as SupportedCurrency, locale)}
                </td>
                <td className="p-3">
                  <StatusBadge tone={s.isActive ? "success" : "neutral"}>
                    {s.isActive ? tCommon("status.active") : tCommon("status.archived")}
                  </StatusBadge>
                </td>
                <td className="p-3 text-end">
                  <Button size="sm" variant="secondary" onClick={() => toggleActive(s.id, s.isActive)}>
                    {s.isActive ? "Disable" : "Activate"}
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
