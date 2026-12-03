import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Check } from "lucide-react";
import { getPublicCatalogData } from "@/lib/data/public-queries";
import { formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";
import { SpotlightSurface } from "@/components/ui/spotlight-surface";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function PackagesPage() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("public");
  const tCommon = await getTranslations("common");
  const catalog = await getPublicCatalogData();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl space-y-3">
        <h1 className="text-3xl sm:text-4xl font-bold text-ink">{t("packagesSection.title")}</h1>
        <p className="text-base text-ink-muted">{t("packagesSection.subtitle")}</p>
      </div>

      {catalog.packages.length === 0 ? (
        <EmptyState
          title={t("packagesSection.empty")}
          action={
            <Link href="/consultation">
              <Button>{t("packagesSection.requestQuote")}</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {catalog.packages.map((pkg) => {
            const feats = catalog.packageFeatures.filter((f) => f.packageId === pkg.id);
            const limits = catalog.packageLimits.filter((l) => l.packageId === pkg.id);
            return (
              <SpotlightSurface key={pkg.id} className="p-7 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-ink">
                      {pickLocalized(locale, pkg.nameEn, pkg.nameAr)}
                    </h2>
                    <StatusBadge tone="primary">
                      {tCommon(`cycles.${pkg.billingCycle}`)}
                    </StatusBadge>
                  </div>
                  <p className="text-sm text-ink-muted">
                    {pickLocalized(locale, pkg.descriptionEn, pkg.descriptionAr)}
                  </p>
                  <div className="font-mono text-2xl font-bold text-ink">
                    {pkg.priceMinor !== null
                      ? formatMoneyMinor(pkg.priceMinor, pkg.currency as SupportedCurrency, locale)
                      : tCommon("cycles.custom")}
                  </div>
                  <div className="text-xs text-primary font-medium">
                    {pickLocalized(locale, pkg.supportLevelEn, pkg.supportLevelAr)}
                    {pkg.includesHosting ? ` • ${t("packagesSection.includesHosting")}` : ""}
                  </div>

                  {limits.length > 0 ? (
                    <div className="rounded bg-surface-low border border-border p-3 space-y-1.5">
                      {limits.map((lim) => (
                        <div key={lim.id} className="flex items-center justify-between text-xs">
                          <span className="text-ink-muted">
                            {pickLocalized(locale, lim.labelEn, lim.labelAr)}
                          </span>
                          <span className="font-mono font-semibold text-ink">
                            {lim.limitValue < 0 ? "∞" : lim.limitValue} {lim.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <ul className="space-y-2">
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
  );
}
