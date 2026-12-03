"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { pickLocalized } from "@/lib/i18n/format";

export interface ServiceOption {
  slug: string;
  nameEn: string;
  nameAr: string;
}

export function ConsultationForm({ services }: { services: ServiceOption[] }) {
  const locale = useLocale() as "en" | "ar";
  const t = useTranslations("public.contact");
  const tCommon = useTranslations("common");

  const [businessName, setBusinessName] = React.useState("");
  const [contactName, setContactName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [industry, setIndustry] = React.useState("");
  const [estimatedNeed, setEstimatedNeed] = React.useState("");
  const [preferredContactMethod, setPreferredContactMethod] = React.useState<
    "whatsapp" | "phone" | "email"
  >("whatsapp");
  const [requiredServices, setRequiredServices] = React.useState<string[]>([]);
  const [message, setMessage] = React.useState("");
  const [honeypot, setHoneypot] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submittedId, setSubmittedId] = React.useState<string | null>(null);

  function toggleService(slug: string) {
    setRequiredServices((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          contactName,
          phone,
          email,
          industry,
          requiredServices,
          estimatedNeed,
          preferredContactMethod,
          message,
          honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data?.error?.message || tCommon("validation.serverError"));
        return;
      }
      setSubmittedId(data.data.leadId);
    } catch {
      setError(tCommon("validation.serverError"));
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedId) {
    return (
      <div className="rounded-xl border border-secondary bg-primary-container p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-primary mb-3" />
        <h3 className="text-lg font-semibold text-primary-on-container">{t("successTitle")}</h3>
        <p className="mt-2 text-sm text-primary-on-container/90 max-w-md mx-auto">
          {t("successBody")}
        </p>
        <p className="mt-3 font-mono text-xs text-primary">{submittedId}</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border border-border bg-surface p-6 sm:p-8 shadow-card space-y-5"
    >
      {/* Invisible spam honeypot */}
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1.5 text-sm">
          <span className="font-medium text-ink">{t("businessName")}</span>
          <Input
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium text-ink">{t("contactName")}</span>
          <Input
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium text-ink">{t("phone")}</span>
          <Input
            required
            type="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium text-ink">{t("email")}</span>
          <Input
            required
            type="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium text-ink">{t("industry")}</span>
          <Input required value={industry} onChange={(e) => setIndustry(e.target.value)} />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium text-ink">{t("preferredMethod")}</span>
          <Select
            value={preferredContactMethod}
            onChange={(e) =>
              setPreferredContactMethod(e.target.value as "whatsapp" | "phone" | "email")
            }
          >
            <option value="whatsapp">{t("methodWhatsapp")}</option>
            <option value="phone">{t("methodPhone")}</option>
            <option value="email">{t("methodEmail")}</option>
          </Select>
        </label>
      </div>

      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-ink">{t("estimatedNeed")}</span>
        <Input value={estimatedNeed} onChange={(e) => setEstimatedNeed(e.target.value)} />
      </label>

      {services.length > 0 ? (
        <div className="space-y-2">
          <div className="text-sm font-medium text-ink">{t("requiredServices")}</div>
          <div className="flex flex-wrap gap-2">
            {services.map((svc) => {
              const selected = requiredServices.includes(svc.slug);
              return (
                <button
                  key={svc.slug}
                  type="button"
                  onClick={() => toggleService(svc.slug)}
                  className={
                    selected
                      ? "rounded-full border border-primary bg-primary-container px-3 py-1.5 text-xs font-medium text-primary-on-container"
                      : "rounded-full border border-border bg-surface-low px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                  }
                >
                  {pickLocalized(locale, svc.nameEn, svc.nameAr)}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-ink">{t("message")}</span>
        <Textarea
          required
          minLength={10}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>

      {error ? (
        <div className="rounded border border-danger/30 bg-danger-container px-3 py-2 text-xs text-danger-foreground">
          {error}
        </div>
      ) : null}

      <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? "..." : t("submitButton")}
      </Button>
    </form>
  );
}
