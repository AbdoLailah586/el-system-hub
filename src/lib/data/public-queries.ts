import { asc, desc, eq } from "drizzle-orm";
import { isDatabaseConfigured, withTenantContext } from "@/db";
import {
  faqs,
  packageFeatures,
  packageLimits,
  packageServices,
  packages,
  projects,
  serviceCategories,
  services,
} from "@/db/schema";

export async function getPublicCatalogData() {
  if (!isDatabaseConfigured()) {
    return {
      categories: [],
      services: [],
      packages: [],
      packageFeatures: [],
      packageLimits: [],
      packageServices: [],
      portfolioProjects: [],
      faqs: [],
    };
  }

  try {
    return await withTenantContext({ bypassRls: true }, async (tx) => {
      const [
        categoriesRows,
        servicesRows,
        packagesRows,
        pkgFeaturesRows,
        pkgLimitsRows,
        pkgServicesRows,
        portfolioRows,
        faqRows,
      ] = await Promise.all([
        tx
          .select()
          .from(serviceCategories)
          .where(eq(serviceCategories.isActive, true))
          .orderBy(asc(serviceCategories.sortOrder)),
        tx
          .select()
          .from(services)
          .where(eq(services.isPublic, true))
          .orderBy(asc(services.sortOrder)),
        tx
          .select()
          .from(packages)
          .where(eq(packages.isPublic, true))
          .orderBy(asc(packages.sortOrder)),
        tx.select().from(packageFeatures).orderBy(asc(packageFeatures.sortOrder)),
        tx.select().from(packageLimits),
        tx.select().from(packageServices),
        tx
          .select()
          .from(projects)
          .where(eq(projects.isCaseStudyPublic, true))
          .orderBy(desc(projects.createdAt)),
        tx.select().from(faqs).where(eq(faqs.isPublic, true)).orderBy(asc(faqs.sortOrder)),
      ]);

      return {
        categories: categoriesRows,
        services: servicesRows.filter((s) => s.isActive),
        packages: packagesRows.filter((p) => p.isActive),
        packageFeatures: pkgFeaturesRows,
        packageLimits: pkgLimitsRows,
        packageServices: pkgServicesRows,
        portfolioProjects: portfolioRows,
        faqs: faqRows,
      };
    });
  } catch {
    return {
      categories: [],
      services: [],
      packages: [],
      packageFeatures: [],
      packageLimits: [],
      packageServices: [],
      portfolioProjects: [],
      faqs: [],
    };
  }
}

export async function getPublicCaseStudyBySlug(slug: string) {
  if (!isDatabaseConfigured()) return null;
  try {
    return await withTenantContext({ bypassRls: true }, async (tx) => {
      const [project] = await tx
        .select()
        .from(projects)
        .where(eq(projects.slug, slug))
        .limit(1);
      if (!project || !project.isCaseStudyPublic) return null;
      return project;
    });
  } catch {
    return null;
  }
}
