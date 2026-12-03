import * as React from "react";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentAuthContext } from "@/lib/auth/session";
import { WorkspaceShell } from "@/components/layout/workspace-shell";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const auth = await getCurrentAuthContext();
  if (!auth) {
    redirect("/login");
  }
  if (!auth.activeClientId) {
    if (auth.accountType === "admin" || auth.accountType === "staff") {
      redirect("/admin");
    }
    redirect("/login");
  }

  const t = await getTranslations("portal.nav");
  const tCommon = await getTranslations("common.nav");

  const navItems = [
    { href: "/portal", label: t("overview") },
    { href: "/portal/website", label: t("website") },
    { href: "/portal/services", label: t("services") },
    { href: "/portal/subscription", label: t("subscription") },
    { href: "/portal/operations", label: t("operations") },
    { href: "/portal/integrations", label: t("integrations") },
    { href: "/portal/payments", label: t("payments") },
    { href: "/portal/support", label: t("support") },
    { href: "/portal/settings", label: t("settings") },
  ];

  return (
    <WorkspaceShell
      title={tCommon("clientPortal")}
      userEmail={auth.email}
      userName={auth.name}
      navItems={navItems}
    >
      {children}
    </WorkspaceShell>
  );
}
