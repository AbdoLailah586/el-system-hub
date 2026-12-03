import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { getPublicCatalogData } from "@/lib/data/public-queries";
import { pickLocalized } from "@/lib/i18n/format";
import { SpotlightSurface } from "@/components/ui/spotlight-surface";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("public.portfolioSection");
  const catalog = await getPublicCatalogData();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl space-y-3">
        <h1 className="text-3xl sm:text-4xl font-bold text-ink">{t("title")}</h1>
        <p className="text-base text-ink-muted">{t("subtitle")}</p>
      </div>

      {catalog.portfolioProjects.length === 0 ? (
        <EmptyState title={t("empty")} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {catalog.portfolioProjects.map((proj) => (
            <SpotlightSurface key={proj.id} className="p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge tone="primary">{proj.industry}</StatusBadge>
                  <StatusBadge tone="neutral">{proj.projectType}</StatusBadge>
                </div>
                <h2 className="text-xl font-bold text-ink">
                  {pickLocalized(locale, proj.nameEn, proj.nameAr)}
                </h2>
                <p className="text-sm text-ink-muted">
                  {pickLocalized(locale, proj.descriptionEn, proj.descriptionAr)}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {proj.technologies.map((tech, idx) => (
                    <span
                      key={idx}
                      className="rounded border border-border bg-surface-low px-2 py-0.5 font-mono text-[11px] text-ink-muted"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
              <Link href={`/portfolio/${proj.slug}`} className="text-sm font-semibold text-primary hover:underline">
                {t("viewCaseStudy")}
              </Link>
            </SpotlightSurface>
          ))}
        </div>
      )}
    </div>
  );
}
