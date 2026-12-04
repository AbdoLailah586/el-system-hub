import { revalidateTag } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { serviceCategories, services } from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";
import { createServiceSchema } from "@/lib/validation/schemas";

const toggleSchema = z.object({
  id: z.string().uuid(),
  isPublic: z.boolean().optional(),
  isActive: z.boolean().optional(),
  baseMonthlyPriceMinor: z.number().int().min(0).optional(),
});

export async function GET() {
  try {
    await requireAdmin("catalog.read");
    const data = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [cats, svcs] = await Promise.all([
        tx.select().from(serviceCategories).orderBy(asc(serviceCategories.sortOrder)),
        tx.select().from(services).orderBy(asc(services.sortOrder)),
      ]);
      return { categories: cats, services: svcs };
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
    const body = createServiceSchema.parse(await req.json());

    const created = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [row] = await tx.insert(services).values(body).returning();
      return row;
    });

    await recordAuditLog({
      actorUserId: admin.userId,
      action: "service.created",
      resourceType: "service",
      resourceId: created.id,
      metadata: { slug: created.slug },
    });

    revalidateTag("public-catalog");
    return jsonOk({ service: created }, 201);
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
        .update(services)
        .set({
          ...(body.isPublic !== undefined ? { isPublic: body.isPublic } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
          ...(body.baseMonthlyPriceMinor !== undefined
            ? { baseMonthlyPriceMinor: body.baseMonthlyPriceMinor }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(services.id, body.id))
        .returning();
      return row;
    });

    await recordAuditLog({
      actorUserId: admin.userId,
      action: "service.updated",
      resourceType: "service",
      resourceId: body.id,
    });

    revalidateTag("public-catalog");
    return jsonOk({ service: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
