import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getPublicCaseStudyBySlug } from "@/lib/data/public-queries";
import { pickLocalized } from "@/lib/i18n/format";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CaseStudyDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getPublicCaseStudyBySlug(slug);
  if (!project) notFound();

  const locale = (await getLocale()) as "en" | "ar";
  const tCommon = await getTranslations("common");

  return (
    <article className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <Link href="/portfolio">
        <Button variant="ghost" size="sm">{tCommon("actions.back")}</Button>
      </Link>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <StatusBadge tone="primary">{project.industry}</StatusBadge>
          <StatusBadge tone="neutral">{project.projectType}</StatusBadge>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-ink">
          {pickLocalized(locale, project.nameEn, project.nameAr)}
        </h1>
        <p className="text-base text-ink-muted">
          {pickLocalized(locale, project.descriptionEn, project.descriptionAr)}
        </p>
      </div>

      {project.prodUrl ? (
        <a
          href={project.prodUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-sm font-mono text-primary hover:underline"
        >
          {project.prodUrl}
        </a>
      ) : null}

      <div className="rounded-xl border border-border bg-surface-low p-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {project.technologies.map((tech, i) => (
            <StatusBadge key={i} tone="neutral">{tech}</StatusBadge>
          ))}
        </div>
        <div className="prose prose-sm max-w-none text-ink leading-relaxed whitespace-pre-wrap">
          {pickLocalized(
            locale,
            project.caseStudyEn || project.descriptionEn,
            project.caseStudyAr || project.descriptionAr
          )}
        </div>
      </div>
    </article>
  );
}
