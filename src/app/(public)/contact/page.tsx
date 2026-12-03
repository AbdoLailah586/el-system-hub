import { getTranslations } from "next-intl/server";
import { getPublicCatalogData } from "@/lib/data/public-queries";
import { ConsultationForm } from "@/components/marketing/consultation-form";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const t = await getTranslations("public.contact");
  const catalog = await getPublicCatalogData();

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">{t("title")}</h1>
        <p className="text-base text-ink-muted">{t("subtitle")}</p>
      </div>
      <ConsultationForm
        services={catalog.services.map((s) => ({
          slug: s.slug,
          nameEn: s.nameEn,
          nameAr: s.nameAr,
        }))}
      />
    </div>
  );
}
