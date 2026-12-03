import { z } from "zod";
import { withTenantContext } from "@/db";
import { supportTickets, ticketMessages } from "@/db/schema";
import { assertSameOriginRequest, requireClientAccess } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { createNotification } from "@/lib/outbox";

const schema = z.object({
  serviceSlug: z.string().min(2).max(120),
  serviceName: z.string().min(2).max(160),
  notes: z.string().max(1000).optional(),
});

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const { auth, clientId } = await requireClientAccess();
    const body = schema.parse(await req.json());

    const ticketNumber = `UPG-${Date.now().toString().slice(-6)}`;
    const ticket = await withTenantContext({ clientId }, async (tx) => {
      const [t] = await tx
        .insert(supportTickets)
        .values({
          clientId,
          ticketNumber,
          subject: `Upgrade Request: ${body.serviceName}`,
          category: "upgrade",
          priority: "medium",
          status: "open",
          createdByUserId: auth.userId,
        })
        .returning();

      await tx.insert(ticketMessages).values({
        ticketId: t.id,
        clientId,
        senderUserId: auth.userId,
        isInternalNote: false,
        body: body.notes || `Requested activation of service: ${body.serviceSlug}`,
      });

      return t;
    });

    await createNotification({
      clientId,
      audience: "admin",
      severity: "info",
      titleEn: `Service Upgrade Request: ${body.serviceName}`,
      titleAr: `طلب ترقية خدمة: ${body.serviceName}`,
      bodyEn: `Client workspace requested activation of ${body.serviceName}.`,
      bodyAr: `طلب العميل تفعيل خدمة ${body.serviceName}.`,
      linkUrl: `/admin/clients/${clientId}`,
    });

    return jsonOk({ ticket }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
