import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { getPublicCatalogData } from "@/lib/data/public-queries";
import { formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";
import { SpotlightSurface } from "@/components/ui/spotlight-surface";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("public");
  const catalog = await getPublicCatalogData();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="max-w-2xl space-y-3">
        <h1 className="text-3xl sm:text-4xl font-bold text-ink">{t("servicesSection.title")}</h1>
        <p className="text-base text-ink-muted">{t("servicesSection.subtitle")}</p>
      </div>

      {catalog.categories.length === 0 ? (
        <EmptyState title={t("servicesSection.empty")} />
      ) : (
        <div className="space-y-12">
          {catalog.categories.map((cat) => {
            const catServices = catalog.services.filter((s) => s.categoryId === cat.id);
            return (
              <section key={cat.id} className="space-y-5">
                <div className="border-b border-border pb-3">
                  <h2 className="text-xl font-bold text-ink">
                    {pickLocalized(locale, cat.nameEn, cat.nameAr)}
                  </h2>
                  <p className="text-sm text-ink-muted mt-1">
                    {pickLocalized(locale, cat.descriptionEn, cat.descriptionAr)}
                  </p>
                </div>

                {catServices.length === 0 ? (
                  <p className="text-sm text-ink-muted">{t("servicesSection.empty")}</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {catServices.map((svc) => {
                      const features = locale === "ar" ? svc.featuresAr : svc.featuresEn;
                      return (
                        <SpotlightSurface key={svc.id} className="p-6 flex flex-col justify-between gap-5">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <StatusBadge tone={svc.isAddonOnly ? "info" : "primary"}>
                                {svc.isAddonOnly ? "Add-on" : "Module"}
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
                            <p className="text-sm text-ink-muted">
                              {pickLocalized(locale, svc.descriptionEn, svc.descriptionAr)}
                            </p>
                            {features.length > 0 ? (
                              <ul className="space-y-1.5 pt-1 text-xs text-ink">
                                {features.map((f, i) => (
                                  <li key={i}>• {f}</li>
                                ))}
                              </ul>
                            ) : null}
                          </div>
                          <Link href="/consultation">
                            <Button variant="secondary" size="sm" className="w-full">
                              {t("packagesSection.requestQuote")}
                            </Button>
                          </Link>
                        </SpotlightSurface>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
