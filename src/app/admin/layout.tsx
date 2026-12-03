import * as React from "react";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentAuthContext } from "@/lib/auth/session";
import { WorkspaceShell } from "@/components/layout/workspace-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await getCurrentAuthContext();
  if (!auth) {
    redirect("/login");
  }
  if (auth.accountType !== "admin" && auth.accountType !== "staff") {
    redirect("/portal");
  }
  if (auth.twoFactorEnabled && !auth.twoFactorVerified) {
    redirect("/login");
  }

  const t = await getTranslations("admin.nav");
  const tCommon = await getTranslations("common.nav");

  const navItems = [
    { href: "/admin", label: t("overview") },
    { href: "/admin/clients", label: t("clients") },
    { href: "/admin/leads", label: t("leads") },
    { href: "/admin/services", label: t("services") },
    { href: "/admin/packages", label: t("packages") },
    { href: "/admin/subscriptions", label: t("subscriptions") },
    { href: "/admin/finance", label: t("finance") },
    { href: "/admin/infrastructure", label: t("infrastructure") },
    { href: "/admin/monitoring", label: t("monitoring") },
    { href: "/admin/operations", label: t("operations") },
    { href: "/admin/integrations", label: t("integrations") },
    { href: "/admin/support", label: t("support") },
    { href: "/admin/audit", label: t("audit") },
  ];

  return (
    <WorkspaceShell
      title={tCommon("adminConsole")}
      userEmail={auth.email}
      userName={auth.name}
      navItems={navItems}
    >
      {children}
    </WorkspaceShell>
  );
}
