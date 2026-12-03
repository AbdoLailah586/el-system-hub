"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { formatDate, pickLocalized } from "@/lib/i18n/format";

export function InfraPanel({
  clients,
  projects,
  domains,
  hosting,
  databases,
}: {
  clients: Array<{ id: string; brandName: string }>;
  projects: Array<{ id: string; slug: string; nameEn: string; nameAr: string; status: string; githubRepo: string | null; prodUrl: string | null }>;
  domains: Array<{ id: string; domainName: string; registrar: string; sslStatus: string; expiresAt: string | Date }>;
  hosting: Array<{ id: string; provider: string; planName: string; productionUrl: string | null; status: string }>;
  databases: Array<{ id: string; identifier: string; provider: string; databaseName: string; environment: string; status: string }>;
}) {
  const router = useRouter();
  const locale = useLocale() as "en" | "ar";
  const tCommon = useTranslations("common");

  const [clientId, setClientId] = React.useState(clients[0]?.id ?? "");
  const [slug, setSlug] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [nameAr, setNameAr] = React.useState("");
  const [githubRepo, setGithubRepo] = React.useState("");
  const [prodUrl, setProdUrl] = React.useState("");

  const [domainName, setDomainName] = React.useState("");
  const [registrar, setRegistrar] = React.useState("Cloudflare");
  const [expiresAt, setExpiresAt] = React.useState("2027-12-01");

  const [dbIdentifier, setDbIdentifier] = React.useState("");
  const [neonProjectId, setNeonProjectId] = React.useState("");

  async function addProject(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    await fetch("/api/admin/infrastructure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_project",
        clientId,
        slug,
        nameEn,
        nameAr,
        descriptionEn: `${nameEn} custom storefront & automation platform.`,
        descriptionAr: `منصة متجر وأتمتة مخصصة لـ ${nameAr}.`,
        projectType: "custom_ecommerce",
        industry: "Commerce",
        githubRepo: githubRepo || undefined,
        prodUrl: prodUrl || undefined,
      }),
    });
    setSlug("");
    setNameEn("");
    setNameAr("");
    router.refresh();
  }

  async function addDomain(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    await fetch("/api/admin/infrastructure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_domain",
        clientId,
        domainName,
        registrar,
        expiresAt: new Date(expiresAt).toISOString(),
        sslStatus: "active",
      }),
    });
    setDomainName("");
    router.refresh();
  }

  async function addDatabase(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/infrastructure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_database",
        clientId: clientId || null,
        provider: "neon",
        identifier: dbIdentifier,
        neonProjectId: neonProjectId || undefined,
      }),
    });
    setDbIdentifier("");
    setNeonProjectId("");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form onSubmit={addProject} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">Register Project</h3>
          <Select value={clientId} onChange={(e) => setClientId(e.target.value)} required>
            <option value="">Select Client</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.brandName}</option>)}
          </Select>
          <Input required placeholder="project-slug" dir="ltr" value={slug} onChange={(e) => setSlug(e.target.value)} />
          <Input required placeholder="Project Name (EN)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
          <Input required placeholder="اسم المشروع (AR)" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
          <Input placeholder="owner/repo" dir="ltr" value={githubRepo} onChange={(e) => setGithubRepo(e.target.value)} />
          <Input placeholder="https://store.example.com" dir="ltr" value={prodUrl} onChange={(e) => setProdUrl(e.target.value)} />
          <Button type="submit" size="sm" disabled={!clientId}>{tCommon("actions.create")}</Button>
        </form>

        <form onSubmit={addDomain} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">Register Domain & SSL</h3>
          <Input required placeholder="merchant.com" dir="ltr" value={domainName} onChange={(e) => setDomainName(e.target.value)} />
          <Input required placeholder="Registrar" value={registrar} onChange={(e) => setRegistrar(e.target.value)} />
          <Input required type="date" dir="ltr" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          <Button type="submit" size="sm" disabled={!clientId}>{tCommon("actions.create")}</Button>
        </form>

        <form onSubmit={addDatabase} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">Register Database Resource</h3>
          <Input required placeholder="identifier (e.g. client-store-db)" dir="ltr" value={dbIdentifier} onChange={(e) => setDbIdentifier(e.target.value)} />
          <Input placeholder="Neon Project ID (optional)" dir="ltr" value={neonProjectId} onChange={(e) => setNeonProjectId(e.target.value)} />
          <Button type="submit" size="sm">{tCommon("actions.create")}</Button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">Projects ({projects.length})</h3>
          {projects.map((p) => (
            <div key={p.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <div>
                <div className="font-semibold">{pickLocalized(locale, p.nameEn, p.nameAr)}</div>
                <div className="font-mono text-ink-muted">{p.githubRepo || p.prodUrl || p.slug}</div>
              </div>
              <StatusBadge tone={statusTone(p.status)}>{p.status}</StatusBadge>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">Domains ({domains.length})</h3>
          {domains.map((d) => (
            <div key={d.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <div>
                <div className="font-mono font-semibold">{d.domainName}</div>
                <div className="text-ink-muted">{d.registrar} • {formatDate(d.expiresAt, locale)}</div>
              </div>
              <StatusBadge tone={statusTone(d.sslStatus)}>SSL: {d.sslStatus}</StatusBadge>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">Hosting ({hosting.length})</h3>
          {hosting.map((h) => (
            <div key={h.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <div>
                <div className="font-semibold">{h.provider} — {h.planName}</div>
                <div className="font-mono text-ink-muted">{h.productionUrl || "—"}</div>
              </div>
              <StatusBadge tone={statusTone(h.status)}>{h.status}</StatusBadge>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-ink">Databases ({databases.length})</h3>
          {databases.map((db) => (
            <div key={db.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
              <div>
                <div className="font-mono font-semibold">{db.identifier}</div>
                <div className="text-ink-muted">{db.provider} • {db.databaseName} ({db.environment})</div>
              </div>
              <StatusBadge tone={statusTone(db.status)}>{db.status}</StatusBadge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
