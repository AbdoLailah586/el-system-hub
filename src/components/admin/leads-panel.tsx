"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/input";

export interface LeadRow {
  id: string;
  businessName: string;
  contactName: string;
  phone: string;
  email: string;
  industry: string;
  preferredContactMethod: string;
  status: string;
  convertedClientId: string | null;
}

export function LeadsPanel({ initialLeads }: { initialLeads: LeadRow[] }) {
  const router = useRouter();
  const tCommon = useTranslations("common");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function updateStatus(leadId: string, status: string) {
    setBusyId(leadId);
    try {
      await fetch("/api/admin/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_status", leadId, status }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function convertLead(lead: LeadRow) {
    setBusyId(lead.id);
    try {
      const slug = lead.businessName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 18) || "client";
      const code = `${slug}-${Date.now().toString(36).slice(-4)}`;
      await fetch("/api/admin/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "convert_to_client",
          leadId: lead.id,
          clientCode: code,
          defaultCurrency: "EGP",
        }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  if (initialLeads.length === 0) {
    return <EmptyState title={tCommon("empty.noRecords")} />;
  }

  return (
    <div className="rounded-lg border border-border bg-surface shadow-card overflow-x-auto">
      <table className="w-full text-start text-xs">
        <thead className="border-b border-border bg-surface-low text-ink-muted">
          <tr>
            <th className="p-3 text-start">Business</th>
            <th className="p-3 text-start">Contact</th>
            <th className="p-3 text-start">Industry</th>
            <th className="p-3 text-start">Status</th>
            <th className="p-3 text-end">Pipeline Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {initialLeads.map((lead) => (
            <tr key={lead.id}>
              <td className="p-3 font-semibold text-ink">{lead.businessName}</td>
              <td className="p-3">
                <div>{lead.contactName}</div>
                <div className="font-mono text-ink-muted">{lead.phone} • {lead.email}</div>
              </td>
              <td className="p-3 text-ink-muted">{lead.industry}</td>
              <td className="p-3">
                <StatusBadge tone={statusTone(lead.status)}>
                  {tCommon(`status.${lead.status}`)}
                </StatusBadge>
              </td>
              <td className="p-3 text-end">
                <div className="inline-flex items-center gap-2">
                  <Select
                    disabled={busyId === lead.id}
                    value={lead.status}
                    onChange={(e) => updateStatus(lead.id, e.target.value)}
                    className="h-8 w-36 text-xs"
                  >
                    <option value="new">{tCommon("status.new")}</option>
                    <option value="contacted">{tCommon("status.contacted")}</option>
                    <option value="qualified">{tCommon("status.qualified")}</option>
                    <option value="proposal_sent">{tCommon("status.proposal_sent")}</option>
                    <option value="negotiation">{tCommon("status.negotiation")}</option>
                    <option value="converted">{tCommon("status.converted")}</option>
                    <option value="lost">{tCommon("status.lost")}</option>
                  </Select>
                  {!lead.convertedClientId ? (
                    <Button
                      size="sm"
                      variant="subtle"
                      disabled={busyId === lead.id}
                      onClick={() => convertLead(lead)}
                    >
                      Convert
                    </Button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
