import * as React from "react";
import { getCurrentAuthContext } from "@/lib/auth/session";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getCurrentAuthContext().catch(() => null);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <PublicHeader isAuthenticated={Boolean(auth)} accountType={auth?.accountType} />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
