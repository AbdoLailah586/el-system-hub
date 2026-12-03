import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { EcosystemSimulator } from "@/components/marketing/ecosystem-simulator";
import { Button } from "@/components/ui/button";

export default async function SolutionsPage() {
  const t = await getTranslations("public");
  const steps = t.raw("howItWorks.steps") as Array<{ title: string; desc: string }>;

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="max-w-3xl space-y-3">
        <h1 className="text-3xl sm:text-4xl font-bold text-ink">{t("simulator.title")}</h1>
        <p className="text-base text-ink-muted">{t("simulator.subtitle")}</p>
      </div>

      <EcosystemSimulator />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {steps.map((s, idx) => (
          <div key={idx} className="rounded-lg border border-border bg-surface-low p-6">
            <h2 className="text-base font-semibold text-ink">{s.title}</h2>
            <p className="mt-2 text-sm text-ink-muted">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-secondary bg-primary-container p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-primary-on-container">{t("contact.title")}</h3>
          <p className="text-sm text-primary-on-container/80 mt-1">{t("contact.subtitle")}</p>
        </div>
        <Link href="/consultation">
          <Button size="lg">{t("hero.primaryCta")}</Button>
        </Link>
      </div>
    </div>
  );
}
