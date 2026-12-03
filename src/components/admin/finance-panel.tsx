"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { formatDate, formatMoneyMinor, type SupportedCurrency } from "@/lib/i18n/format";

export function FinancePanel({
  clients,
  invoices,
  payments,
}: {
  clients: Array<{ id: string; brandName: string }>;
  invoices: Array<{
    id: string;
    clientId: string;
    invoiceNumber: string;
    currency: string;
    totalMinor: number;
    paidMinor: number;
    status: string;
    dueAt: string | Date;
  }>;
  payments: Array<{
    id: string;
    clientId: string;
    invoiceId: string;
    amountMinor: number;
    currency: string;
    method: string;
    status: string;
    referenceCode: string | null;
  }>;
}) {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const t = useTranslations("admin.finance");
  const tCommon = useTranslations("common");

  const [clientId, setClientId] = React.useState(clients[0]?.id ?? "");
  const [subtotalMajor, setSubtotalMajor] = React.useState("5000");
  const [currency, setCurrency] = React.useState("EGP");

  const [payInvoiceId, setPayInvoiceId] = React.useState(invoices[0]?.id ?? "");
  const [payAmountMajor, setPayAmountMajor] = React.useState("5000");
  const [payMethod, setPayMethod] = React.useState("bank_transfer");
  const [refCode, setRefCode] = React.useState("");

  async function issueInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    await fetch("/api/admin/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "issue_invoice",
        clientId,
        currency,
        subtotalMinor: Math.round(Number(subtotalMajor || "0") * 100),
      }),
    });
    router.refresh();
  }

  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();
    const inv = invoices.find((i) => i.id === payInvoiceId);
    if (!inv) return;
    await fetch("/api/admin/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "record_payment",
        data: {
          clientId: inv.clientId,
          invoiceId: inv.id,
          amountMinor: Math.round(Number(payAmountMajor || "0") * 100),
          currency: inv.currency,
          method: payMethod,
          referenceCode: refCode,
        },
      }),
    });
    setRefCode("");
    router.refresh();
  }

  async function verifyPayment(paymentId: string, approve: boolean) {
    await fetch("/api/admin/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify_payment", paymentId, approve }),
    });
    router.refresh();
  }

  const clientMap = new Map(clients.map((c) => [c.id, c.brandName]));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={issueInvoice} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="font-semibold text-sm text-ink">{t("createInvoice")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">Select Client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.brandName}</option>
              ))}
            </Select>
            <Input type="number" min="1" dir="ltr" value={subtotalMajor} onChange={(e) => setSubtotalMajor(e.target.value)} />
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="EGP">EGP</option>
              <option value="SAR">SAR</option>
              <option value="AED">AED</option>
              <option value="USD">USD</option>
            </Select>
          </div>
          <Button type="submit" size="sm" disabled={!clientId}>{t("createInvoice")}</Button>
        </form>

        <form onSubmit={recordPayment} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="font-semibold text-sm text-ink">{t("recordPayment")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Select value={payInvoiceId} onChange={(e) => setPayInvoiceId(e.target.value)}>
              <option value="">Invoice</option>
              {invoices.map((i) => (
                <option key={i.id} value={i.id}>{i.invoiceNumber}</option>
              ))}
            </Select>
            <Input type="number" min="1" dir="ltr" value={payAmountMajor} onChange={(e) => setPayAmountMajor(e.target.value)} />
            <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="manual">Manual</option>
            </Select>
            <Input placeholder="Ref #" dir="ltr" value={refCode} onChange={(e) => setRefCode(e.target.value)} />
          </div>
          <Button type="submit" size="sm" disabled={!payInvoiceId}>{t("recordPayment")}</Button>
        </form>
      </div>

      <div className="rounded-lg border border-border bg-surface shadow-card overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-border bg-surface-low text-ink-muted">
            <tr>
              <th className="p-3 text-start">Invoice</th>
              <th className="p-3 text-start">Client</th>
              <th className="p-3 text-start">Total</th>
              <th className="p-3 text-start">Paid</th>
              <th className="p-3 text-start">Due</th>
              <th className="p-3 text-start">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="p-3 font-mono">{inv.invoiceNumber}</td>
                <td className="p-3 font-semibold">{clientMap.get(inv.clientId) || inv.clientId}</td>
                <td className="p-3 font-mono">{formatMoneyMinor(inv.totalMinor, inv.currency as SupportedCurrency, locale)}</td>
                <td className="p-3 font-mono">{formatMoneyMinor(inv.paidMinor, inv.currency as SupportedCurrency, locale)}</td>
                <td className="p-3">{formatDate(inv.dueAt, locale)}</td>
                <td className="p-3"><StatusBadge tone={statusTone(inv.status)}>{tCommon(`status.${inv.status}`)}</StatusBadge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-border bg-surface shadow-card overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-border bg-surface-low text-ink-muted">
            <tr>
              <th className="p-3 text-start">Method</th>
              <th className="p-3 text-start">Reference</th>
              <th className="p-3 text-start">Amount</th>
              <th className="p-3 text-start">Status</th>
              <th className="p-3 text-end">Verification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="p-3">{p.method}</td>
                <td className="p-3 font-mono">{p.referenceCode || "—"}</td>
                <td className="p-3 font-mono">{formatMoneyMinor(p.amountMinor, p.currency as SupportedCurrency, locale)}</td>
                <td className="p-3"><StatusBadge tone={statusTone(p.status)}>{tCommon(`status.${p.status}`)}</StatusBadge></td>
                <td className="p-3 text-end space-x-2 rtl:space-x-reverse">
                  {p.status === "pending_verification" ? (
                    <>
                      <Button size="sm" onClick={() => verifyPayment(p.id, true)}>{t("verifyPayment")}</Button>
                      <Button size="sm" variant="danger" onClick={() => verifyPayment(p.id, false)}>{t("rejectPayment")}</Button>
                    </>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
