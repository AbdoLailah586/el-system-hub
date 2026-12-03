"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";

export function LocaleSwitcher({ className }: { className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function switchTo(target: "en" | "ar") {
    if (target === locale || pending) return;
    setPending(true);
    try {
      await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: target }),
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className={cn(
        "inline-flex items-center rounded border border-border bg-surface-container p-0.5",
        className
      )}
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        disabled={pending}
        onClick={() => switchTo("en")}
        className={cn(
          "rounded-sm px-2.5 py-1 text-xs font-medium transition-all",
          locale === "en"
            ? "bg-surface text-ink shadow-card"
            : "text-ink-muted hover:text-ink"
        )}
      >
        EN
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => switchTo("ar")}
        className={cn(
          "rounded-sm px-2.5 py-1 text-xs font-medium transition-all",
          locale === "ar"
            ? "bg-surface text-ink shadow-card"
            : "text-ink-muted hover:text-ink"
        )}
      >
        العربية
      </button>
    </div>
  );
}
