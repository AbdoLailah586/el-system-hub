"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function UpgradeRequestButton({
  serviceSlug,
  serviceName,
  label,
}: {
  serviceSlug: string;
  serviceName: string;
  label: string;
}) {
  const router = useRouter();
  const [sent, setSent] = React.useState(false);

  async function requestUpgrade() {
    const res = await fetch("/api/portal/upgrade-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serviceSlug, serviceName }),
    });
    if (res.ok) {
      setSent(true);
      router.refresh();
    }
  }

  return (
    <Button size="sm" variant="secondary" disabled={sent} onClick={requestUpgrade}>
      {sent ? "✓" : label}
    </Button>
  );
}
