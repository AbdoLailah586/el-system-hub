"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  Cpu,
  MessageSquareText,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/badge";

type StageKey = "storefront" | "whatsapp" | "crm" | "inventory";

export function EcosystemSimulator() {
  const t = useTranslations("public");
  const [stage, setStage] = React.useState<StageKey>("storefront");

  const stages: Array<{ key: StageKey; label: string; icon: React.ReactNode }> = [
    { key: "storefront", label: t("simulator.tabs.storefront"), icon: <ShoppingBag className="h-4 w-4" /> },
    { key: "whatsapp", label: t("simulator.tabs.whatsapp"), icon: <MessageSquareText className="h-4 w-4" /> },
    { key: "crm", label: t("simulator.tabs.crm"), icon: <Cpu className="h-4 w-4" /> },
    { key: "inventory", label: t("simulator.tabs.inventory"), icon: <PackageCheck className="h-4 w-4" /> },
  ];

  const detailByStage: Record<StageKey, string> = {
    storefront: t("simulator.storefrontDetail"),
    whatsapp: t("simulator.whatsappDetail"),
    crm: t("simulator.crmDetail"),
    inventory: t("simulator.inventoryDetail"),
  };

  return (
    <div className="liquid-glass rounded-xl border border-border p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-primary" />
          <span className="font-mono text-xs text-ink-muted">hub.elsystemhub.com</span>
        </div>
        <StatusBadge tone="primary">{t("hero.previewPill")}</StatusBadge>
      </div>

      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {stages.map((item) => {
          const active = stage === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setStage(item.key)}
              className={cn(
                "flex items-center gap-2 rounded-md border px-3 py-2.5 text-start text-xs font-medium transition-all",
                active
                  ? "border-primary bg-primary-container text-primary-on-container shadow-card"
                  : "border-border bg-surface text-ink-muted hover:text-ink hover:bg-surface-low"
              )}
            >
              <span className={cn(active ? "text-primary" : "text-ink-muted")}>{item.icon}</span>
              <span className="line-clamp-2">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-lg border border-border bg-surface p-5 shadow-card">
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm text-ink leading-relaxed">{detailByStage[stage]}</p>
          <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded border border-border bg-surface-low p-3">
            <div className="text-[11px] font-medium text-ink-muted">Meta Cloud API</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-ink">
              <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
              <span>Webhook + Signature</span>
            </div>
          </div>
          <div className="rounded border border-border bg-surface-low p-3">
            <div className="text-[11px] font-medium text-ink-muted">Compatibility Graph</div>
            <div className="mt-1 font-mono text-xs text-primary">iPhone 17 Pro Max → USB-C</div>
          </div>
          <div className="rounded border border-border bg-surface-low p-3">
            <div className="text-[11px] font-medium text-ink-muted">PostgreSQL RLS</div>
            <div className="mt-1 font-mono text-xs text-ink">Isolated Tenant Scope</div>
          </div>
        </div>
      </div>

      <p className="mt-3 text-[11px] text-ink-muted">{t("hero.previewDisclaimer")}</p>
    </div>
  );
}
