"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate, formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";

export function SubscriptionsPanel({
  clients,
  packages,
  subscriptions,
}: {
  clients: Array<{ id: string; brandName: string }>;
  packages: Array<{ id: string; nameEn: string; nameAr: string }>;
  subscriptions: Array<{
    id: string;
    clientId: string;
    customName: string | null;
    billingCycle: string;
    currency: string;
    agreedAmountMinor: number;
    status: string;
    renewsAt: string | Date | null;
  }>;
}) {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const tCommon = useTranslations("common");

  const [clientId, setClientId] = React.useState(clients[0]?.id ?? "");
  const [packageId, setPackageId] = React.useState(packages[0]?.id ?? "");
  const [billingCycle, setBillingCycle] = React.useState("monthly");
  const [currency, setCurrency] = React.useState("EGP");
  const [amountMajor, setAmountMajor] = React.useState("5000");
  const [customName, setCustomName] = React.useState("");

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    await fetch("/api/admin/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId,
        packageId: packageId || null,
        customName: customName || undefined,
        billingCycle,
        currency,
        agreedAmountMinor: Math.round(Number(amountMajor || "0") * 100),
        status: "active",
      }),
    });
    router.refresh();
  }

  async function updateStatus(id: string, status: string) {
    await fetch("/api/admin/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    router.refresh();
  }

  const clientMap = new Map(clients.map((c) => [c.id, c.brandName]));

  return (
    <div className="space-y-6">
      <form onSubmit={onCreate} className="rounded-lg border border-border bg-surface p-5 shadow-card grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Select value={clientId} onChange={(e) => setClientId(e.target.value)} required>
          <option value="">Select Client</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>{c.brandName}</option>
          ))}
        </Select>
        <Select value={packageId} onChange={(e) => setPackageId(e.target.value)}>
          <option value="">Custom Agreement</option>
          {packages.map((p) => (
            <option key={p.id} value={p.id}>{pickLocalized(locale, p.nameEn, p.nameAr)}</option>
          ))}
        </Select>
        <Input placeholder="Custom Agreement Name" value={customName} onChange={(e) => setCustomName(e.target.value)} />
        <Select value={billingCycle} onChange={(e) => setBillingCycle(e.target.value)}>
          <option value="monthly">{tCommon("cycles.monthly")}</option>
          <option value="annual">{tCommon("cycles.annual")}</option>
          <option value="one_time">{tCommon("cycles.one_time")}</option>
          <option value="custom">{tCommon("cycles.custom")}</option>
        </Select>
        <div className="flex gap-2">
          <Input type="number" min="0" dir="ltr" value={amountMajor} onChange={(e) => setAmountMajor(e.target.value)} />
          <Select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-28">
            <option value="EGP">EGP</option>
            <option value="SAR">SAR</option>
            <option value="AED">AED</option>
            <option value="USD">USD</option>
          </Select>
        </div>
        <Button type="submit" disabled={!clientId}>{tCommon("actions.create")}</Button>
      </form>

      {subscriptions.length === 0 ? (
        <EmptyState title={tCommon("empty.noRecords")} />
      ) : (
        <div className="rounded-lg border border-border bg-surface shadow-card overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-border bg-surface-low text-ink-muted">
              <tr>
                <th className="p-3 text-start">Client</th>
                <th className="p-3 text-start">Cycle</th>
                <th className="p-3 text-start">Amount</th>
                <th className="p-3 text-start">Renews</th>
                <th className="p-3 text-start">Status</th>
                <th className="p-3 text-end">Lifecycle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {subscriptions.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 font-semibold">{clientMap.get(s.clientId) || s.clientId}</td>
                  <td className="p-3">{tCommon(`cycles.${s.billingCycle}`)}</td>
                  <td className="p-3 font-mono">
                    {formatMoneyMinor(s.agreedAmountMinor, s.currency as SupportedCurrency, locale)}
                  </td>
                  <td className="p-3">{formatDate(s.renewsAt, locale)}</td>
                  <td className="p-3">
                    <StatusBadge tone={statusTone(s.status)}>{tCommon(`status.${s.status}`)}</StatusBadge>
                  </td>
                  <td className="p-3 text-end">
                    <Select
                      value={s.status}
                      onChange={(e) => updateStatus(s.id, e.target.value)}
                      className="h-8 w-36 text-xs inline-block"
                    >
                      <option value="draft">{tCommon("status.draft")}</option>
                      <option value="active">{tCommon("status.active")}</option>
                      <option value="grace_period">{tCommon("status.grace_period")}</option>
                      <option value="past_due">{tCommon("status.past_due")}</option>
                      <option value="suspended">{tCommon("status.suspended")}</option>
                      <option value="cancelled">{tCommon("status.cancelled")}</option>
                    </Select>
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
