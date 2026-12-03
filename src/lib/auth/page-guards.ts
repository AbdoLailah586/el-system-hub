import { redirect } from "next/navigation";
import { getCurrentAuthContext, type AuthenticatedContext } from "./session";
import { hasPermission, type PermissionKey } from "./rbac";

export async function requireAdminPage(
  permission?: PermissionKey
): Promise<AuthenticatedContext> {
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
  if (permission && !hasPermission(auth.permissions, permission)) {
    redirect("/admin");
  }
  return auth;
}

export async function requirePortalPage(): Promise<{
  auth: AuthenticatedContext;
  clientId: string;
}> {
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
  return { auth, clientId: auth.activeClientId };
}
