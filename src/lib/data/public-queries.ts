import { unstable_cache } from "next/cache";
import { asc, desc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured, withTenantContext } from "@/db";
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

const fetchPublicCatalogUncached = async () => {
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
    const db = getDb();
    // Run non-RLS catalog queries in parallel across the connection pool (no tx bottleneck)
    const [
      categoriesRows,
      servicesRows,
      packagesRows,
      pkgFeaturesRows,
      pkgLimitsRows,
      pkgServicesRows,
      faqRows,
      portfolioRows,
    ] = await Promise.all([
      db
        .select()
        .from(serviceCategories)
        .where(eq(serviceCategories.isActive, true))
        .orderBy(asc(serviceCategories.sortOrder)),
      db
        .select()
        .from(services)
        .where(eq(services.isPublic, true))
        .orderBy(asc(services.sortOrder)),
      db
        .select()
        .from(packages)
        .where(eq(packages.isPublic, true))
        .orderBy(asc(packages.sortOrder)),
      db.select().from(packageFeatures).orderBy(asc(packageFeatures.sortOrder)),
      db.select().from(packageLimits),
      db.select().from(packageServices),
      db.select().from(faqs).where(eq(faqs.isPublic, true)).orderBy(asc(faqs.sortOrder)),
      withTenantContext({ bypassRls: true }, (tx) =>
        tx
          .select()
          .from(projects)
          .where(eq(projects.isCaseStudyPublic, true))
          .orderBy(desc(projects.createdAt))
      ),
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
};

export const getPublicCatalogData = unstable_cache(
  fetchPublicCatalogUncached,
  ["public-catalog-v1"],
  { revalidate: 60, tags: ["public-catalog"] }
);

export const getPublicCaseStudyBySlug = unstable_cache(
  async (slug: string) => {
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
  },
  ["public-case-study-v1"],
  { revalidate: 60, tags: ["public-catalog"] }
);
