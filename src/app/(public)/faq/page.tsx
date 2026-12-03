import { getLocale, getTranslations } from "next-intl/server";
import { getPublicCatalogData } from "@/lib/data/public-queries";
import { pickLocalized } from "@/lib/i18n/format";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function FaqPage() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("public.faqSection");
  const catalog = await getPublicCatalogData();

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">{t("title")}</h1>
        <p className="text-base text-ink-muted">{t("subtitle")}</p>
      </div>

      {catalog.faqs.length === 0 ? (
        <EmptyState title={t("empty")} />
      ) : (
        <div className="space-y-4">
          {catalog.faqs.map((item) => (
            <div key={item.id} className="rounded-lg border border-border bg-surface p-6 shadow-card">
              <h2 className="text-base font-semibold text-ink">
                {pickLocalized(locale, item.questionEn, item.questionAr)}
              </h2>
              <p className="mt-2 text-sm text-ink-muted leading-relaxed">
                {pickLocalized(locale, item.answerEn, item.answerAr)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
