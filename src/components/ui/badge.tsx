import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "bg-surface-container text-ink-muted",
        primary: "bg-primary-container text-primary-on-container",
        success: "bg-success-container text-success-foreground",
        warning: "bg-warning-container text-warning-foreground",
        danger: "bg-danger-container text-danger-foreground",
        info: "bg-info-container text-info-foreground",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  }
);

export function StatusBadge({
  tone,
  className,
  children,
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)}>{children}</span>;
}

export function statusTone(status: string): VariantProps<typeof badgeVariants>["tone"] {
  if (
    ["active", "connected", "verified", "paid", "delivered", "online", "ready", "resolved", "converted"].includes(
      status
    )
  ) {
    return "success";
  }
  if (
    [
      "onboarding",
      "in_progress",
      "building",
      "queued",
      "issued",
      "preparing",
      "shipped",
      "new",
      "contacted",
      "qualified",
    ].includes(status)
  ) {
    return "info";
  }
  if (
    [
      "grace_period",
      "pending_verification",
      "pending",
      "partially_paid",
      "waiting_client",
      "warning",
      "expiring_soon",
      "awaiting_credentials",
      "unconfigured",
      "degraded",
    ].includes(status)
  ) {
    return "warning";
  }
  if (["suspended", "past_due", "overdue", "failed", "rejected", "error", "unreachable", "expired", "cancelled"].includes(status)) {
    return "danger";
  }
  return "neutral";
}
