"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LogOut, Menu, X } from "lucide-react";
import { BrandMark } from "./public-chrome";
import { LocaleSwitcher } from "./locale-switcher";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
}

export function WorkspaceShell({
  title,
  userEmail,
  userName,
  navItems,
  children,
}: {
  title: string;
  userEmail: string;
  userName: string;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const t = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-surface-low flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-e border-border bg-surface">
        <div className="h-16 flex items-center px-5 border-b border-border">
          <BrandMark />
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/admin" &&
                item.href !== "/portal" &&
                pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={cn(
                  "flex items-center justify-between rounded px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary-container text-primary-on-container font-semibold"
                    : "text-ink-muted hover:bg-surface-low hover:text-ink"
                )}
              >
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border p-4 flex flex-col gap-2">
          <div className="text-xs font-semibold text-ink truncate">{userName}</div>
          <div className="text-xs text-ink-muted truncate">{userEmail}</div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 inline-flex items-center gap-2 rounded px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger-container transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t("nav.logout")}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 liquid-glass-nav border-b border-border flex items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Open workspace navigation"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded border border-border bg-surface text-ink"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-ink truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            <LocaleSwitcher />
            <Link
              href="/"
              className="hidden sm:inline-flex text-xs font-medium text-ink-muted hover:text-ink"
            >
              {t("nav.home")}
            </Link>
          </div>
        </header>

        {mobileOpen ? (
          <div className="lg:hidden border-b border-border bg-surface px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block rounded px-3 py-2 text-sm font-medium text-ink hover:bg-surface-low"
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-start rounded px-3 py-2 text-sm font-medium text-danger hover:bg-danger-container"
            >
              {t("nav.logout")}
            </button>
          </div>
        ) : null}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
