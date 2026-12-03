import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { supportTickets, ticketMessages } from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { createNotification } from "@/lib/outbox";

const actionSchema = z.object({
  ticketId: z.string().uuid(),
  status: z.enum(["open", "in_progress", "waiting_client", "resolved", "closed"]).optional(),
  messageBody: z.string().min(1).max(4000).optional(),
  isInternalNote: z.boolean().default(false),
});

export async function GET() {
  try {
    await requireAdmin("support.write");
    const data = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [tickets, messages] = await Promise.all([
        tx.select().from(supportTickets).orderBy(desc(supportTickets.updatedAt)),
        tx.select().from(ticketMessages).orderBy(ticketMessages.createdAt),
      ]);
      return { tickets, messages };
    });
    return jsonOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("support.write");
    const body = actionSchema.parse(await req.json());

    const updated = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [ticket] = await tx
        .select()
        .from(supportTickets)
        .where(eq(supportTickets.id, body.ticketId))
        .limit(1);
      if (!ticket) throw new Error("Ticket not found.");

      if (body.status) {
        await tx
          .update(supportTickets)
          .set({ status: body.status, updatedAt: new Date() })
          .where(eq(supportTickets.id, ticket.id));
      }

      if (body.messageBody) {
        await tx.insert(ticketMessages).values({
          ticketId: ticket.id,
          clientId: ticket.clientId,
          senderUserId: admin.userId,
          isInternalNote: body.isInternalNote,
          body: body.messageBody,
        });
      }

      return ticket;
    });

    if (body.messageBody && !body.isInternalNote) {
      await createNotification({
        clientId: updated.clientId,
        audience: "client",
        severity: "info",
        titleEn: `Reply on Ticket ${updated.ticketNumber}`,
        titleAr: `رد جديد على التذكرة ${updated.ticketNumber}`,
        bodyEn: updated.subject,
        bodyAr: updated.subject,
        linkUrl: "/portal/support",
      });
    }

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
