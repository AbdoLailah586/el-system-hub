import { and, desc, eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import { supportTickets, ticketMessages } from "@/db/schema";
import { assertSameOriginRequest, requireClientAccess } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { createNotification } from "@/lib/outbox";
import { createTicketSchema } from "@/lib/validation/schemas";

export async function GET(req: Request) {
  try {
    const requestedClientId = new URL(req.url).searchParams.get("clientId");
    const { clientId } = await requireClientAccess(requestedClientId);

    const data = await withTenantContext({ clientId }, async (tx) => {
      const tickets = await tx
        .select()
        .from(supportTickets)
        .where(eq(supportTickets.clientId, clientId))
        .orderBy(desc(supportTickets.updatedAt));

      // Never return internal admin notes to client portal
      const messages = await tx
        .select()
        .from(ticketMessages)
        .where(and(eq(ticketMessages.clientId, clientId), eq(ticketMessages.isInternalNote, false)))
        .orderBy(ticketMessages.createdAt);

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
    const body = await req.json();
    const { auth, clientId } = await requireClientAccess(body?.clientId);
    const parsed = createTicketSchema.parse(body);

    const ticketNumber = `TKT-${Date.now().toString().slice(-6)}`;
    const created = await withTenantContext({ clientId }, async (tx) => {
      const [ticket] = await tx
        .insert(supportTickets)
        .values({
          clientId,
          ticketNumber,
          subject: parsed.subject,
          category: parsed.category,
          priority: parsed.priority,
          status: "open",
          createdByUserId: auth.userId,
        })
        .returning();

      await tx.insert(ticketMessages).values({
        ticketId: ticket.id,
        clientId,
        senderUserId: auth.userId,
        isInternalNote: false,
        body: parsed.body,
      });

      return ticket;
    });

    await createNotification({
      clientId,
      audience: "admin",
      severity: parsed.priority === "urgent" ? "critical" : "info",
      titleEn: `Client Support Ticket ${created.ticketNumber}`,
      titleAr: `تذكرة دعم فني جديدة ${created.ticketNumber}`,
      bodyEn: created.subject,
      bodyAr: created.subject,
      linkUrl: "/admin/support",
    });

    return jsonOk({ ticket: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
