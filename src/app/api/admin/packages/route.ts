import { revalidateTag } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { packageFeatures, packageLimits, packageServices, packages } from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";
import { createPackageSchema } from "@/lib/validation/schemas";

const toggleSchema = z.object({
  id: z.string().uuid(),
  isPublic: z.boolean().optional(),
  isActive: z.boolean().optional(),
  priceMinor: z.number().int().min(0).nullable().optional(),
});

export async function GET() {
  try {
    await requireAdmin("catalog.read");
    const data = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [pkgRows, limitRows, linkRows, featRows] = await Promise.all([
        tx.select().from(packages).orderBy(asc(packages.sortOrder)),
        tx.select().from(packageLimits),
        tx.select().from(packageServices),
        tx.select().from(packageFeatures).orderBy(asc(packageFeatures.sortOrder)),
      ]);
      return { packages: pkgRows, limits: limitRows, services: linkRows, features: featRows };
    });
    return jsonOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("catalog.write");
    const body = createPackageSchema.parse(await req.json());

    const created = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [pkg] = await tx
        .insert(packages)
        .values({
          slug: body.slug,
          nameEn: body.nameEn,
          nameAr: body.nameAr,
          descriptionEn: body.descriptionEn,
          descriptionAr: body.descriptionAr,
          billingCycle: body.billingCycle,
          priceMinor: body.priceMinor,
          currency: body.currency,
          supportLevelEn: body.supportLevelEn,
          supportLevelAr: body.supportLevelAr,
          includesHosting: body.includesHosting,
          isFeatured: body.isFeatured,
          isPublic: body.isPublic,
          isActive: body.isActive,
        })
        .returning();

      for (const serviceId of body.serviceIds) {
        await tx
          .insert(packageServices)
          .values({ packageId: pkg.id, serviceId, isIncluded: true })
          .onConflictDoNothing();
      }

      for (const limit of body.limits) {
        await tx.insert(packageLimits).values({
          packageId: pkg.id,
          metricKey: limit.metricKey,
          labelEn: limit.labelEn,
          labelAr: limit.labelAr,
          limitValue: limit.limitValue,
          unit: limit.unit,
        });
      }

      return pkg;
    });

    await recordAuditLog({
      actorUserId: admin.userId,
      action: "package.created",
      resourceType: "package",
      resourceId: created.id,
      metadata: { slug: created.slug },
    });

    revalidateTag("public-catalog");
    return jsonOk({ package: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("catalog.write");
    const body = toggleSchema.parse(await req.json());

    const updated = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [row] = await tx
        .update(packages)
        .set({
          ...(body.isPublic !== undefined ? { isPublic: body.isPublic } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
          ...(body.priceMinor !== undefined ? { priceMinor: body.priceMinor } : {}),
          updatedAt: new Date(),
        })
        .where(eq(packages.id, body.id))
        .returning();
      return row;
    });

    await recordAuditLog({
      actorUserId: admin.userId,
      action: "package.updated",
      resourceType: "package",
      resourceId: body.id,
    });

    revalidateTag("public-catalog");
    return jsonOk({ package: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
