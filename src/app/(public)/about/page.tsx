import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

export default async function AboutPage() {
  const t = await getTranslations("public");
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-4">
        <h1 className="text-3xl sm:text-4xl font-bold text-ink">{t("about.title")}</h1>
        <p className="text-lg text-primary font-medium">{t("about.lead")}</p>
        <p className="text-base text-ink-muted leading-relaxed">{t("about.body")}</p>
      </div>
      <div>
        <Link href="/consultation">
          <Button size="lg">{t("hero.primaryCta")}</Button>
        </Link>
      </div>
    </div>
  );
}
