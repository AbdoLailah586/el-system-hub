import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Check, Layers, MessageSquare, ShieldCheck } from "lucide-react";
import { getPublicCatalogData } from "@/lib/data/public-queries";
import { formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";
import { Button } from "@/components/ui/button";
import { SpotlightSurface } from "@/components/ui/spotlight-surface";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { EcosystemSimulator } from "@/components/marketing/ecosystem-simulator";
import { ConsultationForm } from "@/components/marketing/consultation-form";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("public");
  const tCommon = await getTranslations("common");
  const catalog = await getPublicCatalogData();

  const steps = t.raw("howItWorks.steps") as Array<{ title: string; desc: string }>;
  const problemPoints = t.raw("problem.points") as string[];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "el system hub",
    slogan: "Sell More. Handle Less.",
    url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero Section */}
      <section className="hero-dot-canvas border-b border-border bg-surface py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-6">
              <StatusBadge tone="primary">{t("hero.badge")}</StatusBadge>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-ink leading-[1.15]">
                {t("hero.title")}
              </h1>
              <p className="text-base sm:text-lg text-ink-muted leading-relaxed">
                {t("hero.subtitle")}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/consultation">
                  <Button size="lg">
                    <span>{t("hero.primaryCta")}</span>
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                  </Button>
                </Link>
                <Link href="/services">
                  <Button variant="secondary" size="lg">
                    {t("hero.secondaryCta")}
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <EcosystemSimulator />
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Solution Storytelling */}
      <section className="border-b border-border bg-surface-low py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="rounded-xl border border-border bg-surface p-7 shadow-card space-y-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-warning">
              {t("problem.eyebrow")}
            </span>
            <h2 className="text-2xl font-bold text-ink">{t("problem.title")}</h2>
            <p className="text-sm text-ink-muted leading-relaxed">{t("problem.description")}</p>
            <ul className="space-y-2.5 pt-2">
              {problemPoints.map((pt, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-ink">
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-warning shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-secondary bg-primary-container/60 p-7 shadow-card space-y-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              {t("solution.eyebrow")}
            </span>
            <h2 className="text-2xl font-bold text-ink">{t("solution.title")}</h2>
            <p className="text-sm text-ink-muted leading-relaxed">{t("solution.description")}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-lg border border-border bg-surface p-4">
                <Layers className="h-5 w-5 text-primary mb-2" />
                <div className="text-xs font-semibold text-ink">{t("simulator.tabs.storefront")}</div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-4">
                <MessageSquare className="h-5 w-5 text-primary mb-2" />
                <div className="text-xs font-semibold text-ink">{t("simulator.tabs.whatsapp")}</div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-4">
                <ShieldCheck className="h-5 w-5 text-primary mb-2" />
                <div className="text-xs font-semibold text-ink">{t("simulator.tabs.crm")}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Modular Services */}
      <section className="border-b border-border bg-surface py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold text-ink">{t("servicesSection.title")}</h2>
              <p className="mt-2 text-sm sm:text-base text-ink-muted">{t("servicesSection.subtitle")}</p>
            </div>
            <Link href="/services">
              <Button variant="secondary" size="sm">
                {t("hero.secondaryCta")}
              </Button>
            </Link>
          </div>

          {catalog.services.length === 0 ? (
            <EmptyState title={t("servicesSection.empty")} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {catalog.services.slice(0, 6).map((svc) => (
                <SpotlightSurface key={svc.id} className="p-6 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <StatusBadge tone={svc.isAddonOnly ? "info" : "primary"}>
                        {svc.isAddonOnly ? "Add-on" : "Core"}
                      </StatusBadge>
                      {svc.baseMonthlyPriceMinor > 0 ? (
                        <span className="font-mono text-xs font-semibold text-ink-muted">
                          {formatMoneyMinor(
                            svc.baseMonthlyPriceMinor,
                            svc.currency as SupportedCurrency,
                            locale
                          )}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-lg font-semibold text-ink">
                      {pickLocalized(locale, svc.nameEn, svc.nameAr)}
                    </h3>
                    <p className="mt-2 text-sm text-ink-muted">
                      {pickLocalized(locale, svc.summaryEn, svc.summaryAr)}
                    </p>
                  </div>
                </SpotlightSurface>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-border bg-surface-low py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-ink mb-10">{t("howItWorks.title")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((st, idx) => (
              <div key={idx} className="rounded-lg border border-border bg-surface p-6 shadow-card">
                <h3 className="text-base font-semibold text-ink">{st.title}</h3>
                <p className="mt-2 text-sm text-ink-muted leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dynamic Packages Preview */}
      <section className="border-b border-border bg-surface py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold text-ink">{t("packagesSection.title")}</h2>
              <p className="mt-2 text-sm sm:text-base text-ink-muted">{t("packagesSection.subtitle")}</p>
            </div>
            <Link href="/packages">
              <Button variant="secondary" size="sm">{tCommon("nav.packages")}</Button>
            </Link>
          </div>

          {catalog.packages.length === 0 ? (
            <EmptyState
              title={t("packagesSection.empty")}
              action={
                <Link href="/consultation">
                  <Button size="sm">{t("packagesSection.requestQuote")}</Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {catalog.packages.slice(0, 3).map((pkg) => {
                const feats = catalog.packageFeatures.filter((f) => f.packageId === pkg.id);
                return (
                  <SpotlightSurface
                    key={pkg.id}
                    className="p-6 flex flex-col justify-between gap-6"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-ink">
                          {pickLocalized(locale, pkg.nameEn, pkg.nameAr)}
                        </h3>
                        <StatusBadge tone="primary">
                          {tCommon(`cycles.${pkg.billingCycle}`)}
                        </StatusBadge>
                      </div>
                      <p className="mt-2 text-sm text-ink-muted">
                        {pickLocalized(locale, pkg.descriptionEn, pkg.descriptionAr)}
                      </p>
                      <div className="mt-4 font-mono text-2xl font-bold text-ink">
                        {pkg.priceMinor !== null
                          ? formatMoneyMinor(
                              pkg.priceMinor,
                              pkg.currency as SupportedCurrency,
                              locale
                            )
                          : tCommon("cycles.custom")}
                      </div>
                      <ul className="mt-4 space-y-2">
                        {feats.map((f) => (
                          <li key={f.id} className="flex items-center gap-2 text-xs text-ink">
                            <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span>{pickLocalized(locale, f.labelEn, f.labelAr)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Link href="/consultation">
                      <Button className="w-full" variant={pkg.isFeatured ? "primary" : "secondary"}>
                        {t("packagesSection.selectPackage")}
                      </Button>
                    </Link>
                  </SpotlightSurface>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Portfolio Preview */}
      <section className="border-b border-border bg-surface-low py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-3xl font-bold text-ink">{t("portfolioSection.title")}</h2>
            <p className="mt-2 text-sm sm:text-base text-ink-muted">{t("portfolioSection.subtitle")}</p>
          </div>
          {catalog.portfolioProjects.length === 0 ? (
            <EmptyState title={t("portfolioSection.empty")} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {catalog.portfolioProjects.slice(0, 3).map((proj) => (
                <SpotlightSurface key={proj.id} className="p-6 flex flex-col justify-between gap-4">
                  <div>
                    <StatusBadge tone="neutral">{proj.industry}</StatusBadge>
                    <h3 className="mt-3 text-lg font-semibold text-ink">
                      {pickLocalized(locale, proj.nameEn, proj.nameAr)}
                    </h3>
                    <p className="mt-2 text-sm text-ink-muted">
                      {pickLocalized(locale, proj.descriptionEn, proj.descriptionAr)}
                    </p>
                  </div>
                  <Link href={`/portfolio/${proj.slug}`} className="text-sm font-medium text-primary hover:underline">
                    {t("portfolioSection.viewCaseStudy")}
                  </Link>
                </SpotlightSurface>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Consultation CTA Section */}
      <section className="bg-surface py-16 lg:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-ink">{t("contact.title")}</h2>
            <p className="mt-2 text-sm sm:text-base text-ink-muted">{t("contact.subtitle")}</p>
          </div>
          <ConsultationForm
            services={catalog.services.map((s) => ({
              slug: s.slug,
              nameEn: s.nameEn,
              nameAr: s.nameAr,
            }))}
          />
        </div>
      </section>
    </>
  );
}
