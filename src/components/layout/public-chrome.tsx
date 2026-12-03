"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Menu, X } from "lucide-react";
import { LocaleSwitcher } from "./locale-switcher";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function BrandMark() {
  const t = useTranslations("common");
  return (
    <Link href="/" className="flex items-center gap-2.5 shrink-0">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v6m0 6v6M3 12h6m6 0h6" strokeLinecap="round" />
        </svg>
      </span>
      <span className="flex flex-col">
        <span className="text-base font-bold tracking-tight text-ink leading-none">
          {t("brand.name")}
        </span>
        <span className="text-[11px] font-semibold text-primary leading-tight mt-0.5">
          {t("brand.tagline")}
        </span>
      </span>
    </Link>
  );
}

export function PublicHeader({ isAuthenticated, accountType }: { isAuthenticated?: boolean; accountType?: string }) {
  const t = useTranslations("common");
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  const links = [
    { href: "/services", label: t("nav.services") },
    { href: "/solutions", label: t("nav.solutions") },
    { href: "/packages", label: t("nav.packages") },
    { href: "/portfolio", label: t("nav.portfolio") },
    { href: "/about", label: t("nav.about") },
    { href: "/contact", label: t("nav.contact") },
  ];

  const workspaceHref =
    accountType === "admin" || accountType === "staff" ? "/admin" : "/portal";

  return (
    <header className="sticky top-0 z-40 liquid-glass-nav border-b border-border">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandMark />

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-6">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-sm font-medium transition-colors",
                pathname === item.href
                  ? "text-primary font-semibold"
                  : "text-ink-muted hover:text-ink"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <LocaleSwitcher />
          <Link
            href={isAuthenticated ? workspaceHref : "/login"}
            className="hidden sm:inline-flex"
          >
            <Button variant="secondary" size="sm">
              {isAuthenticated
                ? accountType === "admin" || accountType === "staff"
                  ? t("nav.adminConsole")
                  : t("nav.clientPortal")
                : t("nav.login")}
            </Button>
          </Link>
          <Link href="/consultation" className="hidden sm:inline-flex">
            <Button size="sm">{t("nav.consultation")}</Button>
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-border bg-surface text-ink lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-border bg-surface px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-2">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded px-2 py-2 text-sm font-medium text-ink hover:bg-surface-low"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 pt-2 border-t border-border">
              <Link href={isAuthenticated ? workspaceHref : "/login"} onClick={() => setOpen(false)}>
                <Button variant="secondary" className="w-full">
                  {isAuthenticated ? t("nav.clientPortal") : t("nav.login")}
                </Button>
              </Link>
              <Link href="/consultation" onClick={() => setOpen(false)}>
                <Button className="w-full">{t("nav.consultation")}</Button>
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}

export function PublicFooter() {
  const tCommon = useTranslations("common");
  const tPub = useTranslations("public");

  return (
    <footer className="border-t border-border bg-surface-low">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2 flex flex-col gap-3">
            <BrandMark />
            <p className="max-w-md text-sm text-ink-muted leading-relaxed">
              {tPub("footer.summary")}
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle mb-3">
              {tPub("footer.columns.platform")}
            </h4>
            <ul className="space-y-2 text-sm text-ink-muted">
              <li><Link href="/services" className="hover:text-ink">{tCommon("nav.services")}</Link></li>
              <li><Link href="/solutions" className="hover:text-ink">{tCommon("nav.solutions")}</Link></li>
              <li><Link href="/packages" className="hover:text-ink">{tCommon("nav.packages")}</Link></li>
              <li><Link href="/portfolio" className="hover:text-ink">{tCommon("nav.portfolio")}</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle mb-3">
              {tPub("footer.columns.access")}
            </h4>
            <ul className="space-y-2 text-sm text-ink-muted">
              <li><Link href="/about" className="hover:text-ink">{tCommon("nav.about")}</Link></li>
              <li><Link href="/faq" className="hover:text-ink">{tCommon("nav.faq")}</Link></li>
              <li><Link href="/consultation" className="hover:text-ink">{tCommon("nav.consultation")}</Link></li>
              <li><Link href="/login" className="hover:text-ink">{tCommon("nav.login")}</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
          <span>© {new Date().getFullYear()} {tPub("footer.rights")}</span>
          <span className="font-mono">{tCommon("brand.tagline")}</span>
        </div>
      </div>
    </footer>
  );
}
