"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";

export function PackagesPanel({
  packages,
  services,
}: {
  packages: Array<{
    id: string;
    slug: string;
    nameEn: string;
    nameAr: string;
    billingCycle: string;
    priceMinor: number | null;
    currency: string;
    isPublic: boolean;
    isActive: boolean;
  }>;
  services: Array<{ id: string; nameEn: string; nameAr: string }>;
}) {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const tCommon = useTranslations("common");

  const [slug, setSlug] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [nameAr, setNameAr] = React.useState("");
  const [descriptionEn, setDescriptionEn] = React.useState("");
  const [descriptionAr, setDescriptionAr] = React.useState("");
  const [billingCycle, setBillingCycle] = React.useState("monthly");
  const [priceMajor, setPriceMajor] = React.useState("");
  const [currency, setCurrency] = React.useState("EGP");
  const [selectedServices, setSelectedServices] = React.useState<string[]>([]);
  const [waLimit, setWaLimit] = React.useState("5000");
  const [productLimit, setProductLimit] = React.useState("1000");
  const [error, setError] = React.useState<string | null>(null);

  function toggleSvc(id: string) {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/packages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        nameEn,
        nameAr,
        descriptionEn,
        descriptionAr,
        billingCycle,
        priceMinor: priceMajor ? Math.round(Number(priceMajor) * 100) : null,
        currency,
        serviceIds: selectedServices,
        limits: [
          {
            metricKey: "products",
            labelEn: "Products",
            labelAr: "المنتجات",
            limitValue: Number(productLimit || "1000"),
            unit: "items",
          },
          {
            metricKey: "whatsapp_messages",
            labelEn: "WhatsApp Messages / mo",
            labelAr: "رسائل واتساب / شهر",
            limitValue: Number(waLimit || "5000"),
            unit: "messages",
          },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setError(data?.error?.message || "Failed to create package.");
      return;
    }
    setSlug("");
    setNameEn("");
    setNameAr("");
    router.refresh();
  }

  async function toggleActive(id: string, isActive: boolean) {
    await fetch("/api/admin/packages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: !isActive }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onCreate} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input required placeholder="package-slug" dir="ltr" value={slug} onChange={(e) => setSlug(e.target.value)} />
          <Input required placeholder="Package Name (EN)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
          <Input required placeholder="اسم الباقة (AR)" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
          <Select value={billingCycle} onChange={(e) => setBillingCycle(e.target.value)}>
            <option value="monthly">{tCommon("cycles.monthly")}</option>
            <option value="annual">{tCommon("cycles.annual")}</option>
            <option value="one_time">{tCommon("cycles.one_time")}</option>
            <option value="custom">{tCommon("cycles.custom")}</option>
          </Select>
          <Input type="number" min="0" dir="ltr" placeholder="Price (empty = custom quote)" value={priceMajor} onChange={(e) => setPriceMajor(e.target.value)} />
          <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="EGP">EGP</option>
            <option value="SAR">SAR</option>
            <option value="AED">AED</option>
            <option value="USD">USD</option>
          </Select>
          <Input type="number" dir="ltr" placeholder="Product limit (-1 = unlimited)" value={productLimit} onChange={(e) => setProductLimit(e.target.value)} />
          <Input type="number" dir="ltr" placeholder="WhatsApp limit (-1 = unlimited)" value={waLimit} onChange={(e) => setWaLimit(e.target.value)} />
          <Button type="submit">{tCommon("actions.create")}</Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Textarea required placeholder="Description (EN)" value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} />
          <Textarea required placeholder="وصف الباقة (AR)" value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} />
        </div>
        {services.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {services.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleSvc(s.id)}
                className={
                  selectedServices.includes(s.id)
                    ? "rounded-full border border-primary bg-primary-container px-3 py-1 text-xs font-medium text-primary-on-container"
                    : "rounded-full border border-border bg-surface-low px-3 py-1 text-xs text-ink-muted"
                }
              >
                {pickLocalized(locale, s.nameEn, s.nameAr)}
              </button>
            ))}
          </div>
        ) : null}
        {error ? <div className="text-xs text-danger">{error}</div> : null}
      </form>

      <div className="rounded-lg border border-border bg-surface shadow-card overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-border bg-surface-low text-ink-muted">
            <tr>
              <th className="p-3 text-start">Package</th>
              <th className="p-3 text-start">Cycle</th>
              <th className="p-3 text-start">Price</th>
              <th className="p-3 text-start">Status</th>
              <th className="p-3 text-end">Toggle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {packages.map((p) => (
              <tr key={p.id}>
                <td className="p-3 font-semibold">{pickLocalized(locale, p.nameEn, p.nameAr)}</td>
                <td className="p-3">{tCommon(`cycles.${p.billingCycle}`)}</td>
                <td className="p-3 font-mono">
                  {p.priceMinor !== null
                    ? formatMoneyMinor(p.priceMinor, p.currency as SupportedCurrency, locale)
                    : tCommon("cycles.custom")}
                </td>
                <td className="p-3">
                  <StatusBadge tone={p.isActive ? "success" : "neutral"}>
                    {p.isActive ? tCommon("status.active") : tCommon("status.archived")}
                  </StatusBadge>
                </td>
                <td className="p-3 text-end">
                  <Button size="sm" variant="secondary" onClick={() => toggleActive(p.id, p.isActive)}>
                    {p.isActive ? "Deactivate" : "Activate"}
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
