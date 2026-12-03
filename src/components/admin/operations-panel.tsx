"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";

export function OperationsPanel({
  clients,
  products: _products,
  variants,
  orders,
  customers,
  loyaltyAccounts,
}: {
  clients: Array<{ id: string; brandName: string }>;
  products: Array<{ id: string; clientId: string; nameEn: string; nameAr: string; deviceFamily: string | null; connectorType: string | null }>;
  variants: Array<{ id: string; clientId: string; sku: string; nameEn: string; nameAr: string; stockQuantity: number; lowStockThreshold: number }>;
  orders: Array<{ id: string; clientId: string; orderNumber: string; status: string; totalMinor: number; currency: string }>;
  customers: Array<{ id: string; name: string; phone: string; segment: string; totalOrders: number; ownedDeviceTags: string[] }>;
  loyaltyAccounts: Array<{ id: string; customerId: string; pointsBalance: number; tier: string }>;
}) {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const t = useTranslations("admin.operations");
  const tCommon = useTranslations("common");

  const [clientId, setClientId] = React.useState(clients[0]?.id ?? "");
  const [skuPrefix, setSkuPrefix] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [nameAr, setNameAr] = React.useState("");
  const [connectorType, setConnectorType] = React.useState("USB-C");
  const [priceMajor] = React.useState("450");
  const [initialStock, setInitialStock] = React.useState("25");

  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_product",
        clientId,
        skuPrefix,
        nameEn,
        nameAr,
        connectorType: connectorType || undefined,
        basePriceMinor: Math.round(Number(priceMajor || "0") * 100),
        variantSku: `${skuPrefix}-STD`,
        variantNameEn: "Standard",
        variantNameAr: "قياسي",
        initialStock: Number(initialStock || "0"),
      }),
    });
    setSkuPrefix("");
    setNameEn("");
    setNameAr("");
    router.refresh();
  }

  async function transitionOrder(order: { id: string; clientId: string }, toStatus: string) {
    await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "transition_order",
        clientId: order.clientId,
        orderId: order.id,
        toStatus,
      }),
    });
    router.refresh();
  }

  async function adjustStock(v: { id: string; clientId: string }, delta: number) {
    await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "adjust_stock",
        clientId: v.clientId,
        variantId: v.id,
        quantityDelta: delta,
        movementType: "adjustment",
        note: "Admin stock adjustment",
      }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={addProduct} className="rounded-lg border border-border bg-surface p-5 shadow-card grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="">Client</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.brandName}</option>)}
        </Select>
        <Input required placeholder="SKU Prefix" dir="ltr" value={skuPrefix} onChange={(e) => setSkuPrefix(e.target.value)} />
        <Input required placeholder="Product (EN)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        <Input required placeholder="المنتج (AR)" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        <Input placeholder="Connector (e.g. USB-C)" dir="ltr" value={connectorType} onChange={(e) => setConnectorType(e.target.value)} />
        <div className="flex gap-2">
          <Input type="number" min="0" dir="ltr" value={initialStock} onChange={(e) => setInitialStock(e.target.value)} />
          <Button type="submit" disabled={!clientId}>{tCommon("actions.create")}</Button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">{t("orders")} ({orders.length})</h3>
          {orders.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : orders.map((o) => (
            <div key={o.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <div>
                <div className="font-mono font-semibold">{o.orderNumber}</div>
                <div className="text-ink-muted">{formatMoneyMinor(o.totalMinor, o.currency as SupportedCurrency, locale)}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge tone={statusTone(o.status)}>{tCommon(`status.${o.status}`)}</StatusBadge>
                {o.status === "pending" && (
                  <Button size="sm" variant="secondary" onClick={() => transitionOrder(o, "confirmed")}>Confirm</Button>
                )}
                {o.status === "confirmed" && (
                  <Button size="sm" variant="secondary" onClick={() => transitionOrder(o, "preparing")}>Prepare</Button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">{t("inventory")} ({variants.length})</h3>
          {variants.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : variants.map((v) => (
            <div key={v.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <div>
                <div className="font-mono font-semibold">{v.sku}</div>
                <div className="text-ink-muted">{pickLocalized(locale, v.nameEn, v.nameAr)}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge tone={v.stockQuantity <= v.lowStockThreshold ? "warning" : "success"}>
                  Stock: {v.stockQuantity}
                </StatusBadge>
                <Button size="sm" variant="secondary" onClick={() => adjustStock(v, 5)}>+5</Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">{t("crm")} ({customers.length})</h3>
          {customers.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : customers.map((c) => (
            <div key={c.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <div>
                <div className="font-semibold">{c.name}</div>
                <div className="font-mono text-ink-muted">{c.phone} • {c.ownedDeviceTags.join(", ") || "—"}</div>
              </div>
              <StatusBadge tone="primary">{c.segment}</StatusBadge>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">{t("loyalty")} ({loyaltyAccounts.length})</h3>
          {loyaltyAccounts.length === 0 ? <EmptyState title={tCommon("empty.noRecords")} /> : loyaltyAccounts.map((l) => (
            <div key={l.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <span className="font-mono">{l.customerId.slice(0, 8)}</span>
              <span className="font-mono font-semibold">{l.pointsBalance} pts</span>
              <StatusBadge tone="info">{l.tier}</StatusBadge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
