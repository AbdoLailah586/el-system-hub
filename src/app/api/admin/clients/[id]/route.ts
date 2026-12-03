import { eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { clients } from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";

const updateSchema = z.object({
  status: z.enum(["onboarding", "active", "suspended", "archived"]).optional(),
  businessNameEn: z.string().min(2).max(160).optional(),
  businessNameAr: z.string().min(2).max(160).optional(),
  brandName: z.string().min(2).max(120).optional(),
  industry: z.string().min(2).max(120).optional(),
  ownerName: z.string().min(2).max(120).optional(),
  phone: z.string().min(7).max(32).optional(),
  technicalNotes: z.string().max(4000).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("clients.write");
    const { id } = await context.params;
    const body = updateSchema.parse(await req.json());

    const updated = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [row] = await tx
        .update(clients)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(clients.id, id))
        .returning();
      return row ?? null;
    });

    if (!updated) {
      return jsonError(404, "NOT_FOUND", "Client not found.");
    }

    await recordAuditLog({
      actorUserId: admin.userId,
      clientId: id,
      action: "client.updated",
      resourceType: "client",
      resourceId: id,
      metadata: body,
    });

    return jsonOk({ client: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
