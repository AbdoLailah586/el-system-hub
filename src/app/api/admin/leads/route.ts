import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { clients, leadActivities, leads } from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";

const leadActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_status"),
    leadId: z.string().uuid(),
    status: z.enum([
      "new",
      "contacted",
      "qualified",
      "proposal_sent",
      "negotiation",
      "converted",
      "lost",
    ]),
    note: z.string().max(1000).optional(),
    followUpAt: z.string().datetime().nullable().optional(),
  }),
  z.object({
    action: z.literal("convert_to_client"),
    leadId: z.string().uuid(),
    clientCode: z.string().min(2).max(40).regex(/^[a-zA-Z0-9_-]+$/),
    defaultCurrency: z.enum(["EGP", "SAR", "AED", "USD"]).default("EGP"),
  }),
]);

export async function GET() {
  try {
    await requireAdmin("leads.read");
    const rows = await withTenantContext({ bypassRls: true }, (tx) =>
      tx.select().from(leads).orderBy(desc(leads.createdAt))
    );
    return jsonOk({ leads: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("leads.write");
    const body = leadActionSchema.parse(await req.json());

    if (body.action === "update_status") {
      const updated = await withTenantContext({ bypassRls: true }, async (tx) => {
        const [lead] = await tx
          .update(leads)
          .set({
            status: body.status,
            followUpAt: body.followUpAt ? new Date(body.followUpAt) : undefined,
            notes: body.note ?? undefined,
            updatedAt: new Date(),
          })
          .where(eq(leads.id, body.leadId))
          .returning();

        if (!lead) throw new Error("Lead not found.");

        await tx.insert(leadActivities).values({
          leadId: lead.id,
          actorUserId: admin.userId,
          activityType: `status:${body.status}`,
          note: body.note || `Pipeline status moved to ${body.status}.`,
        });

        return lead;
      });

      await recordAuditLog({
        actorUserId: admin.userId,
        action: "lead.status_updated",
        resourceType: "lead",
        resourceId: body.leadId,
        metadata: { status: body.status },
      });

      return jsonOk({ lead: updated });
    }

    // convert_to_client
    const result = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [lead] = await tx.select().from(leads).where(eq(leads.id, body.leadId)).limit(1);
      if (!lead) throw new Error("Lead not found.");
      if (lead.convertedClientId) {
        throw new Error("Lead has already been converted to a client.");
      }

      const [client] = await tx
        .insert(clients)
        .values({
          code: body.clientCode,
          businessNameEn: lead.businessName,
          businessNameAr: lead.businessName,
          brandName: lead.businessName,
          industry: lead.industry,
          ownerName: lead.contactName,
          email: lead.email,
          phone: lead.phone,
          defaultCurrency: body.defaultCurrency,
          status: "onboarding",
        })
        .returning();

      await tx
        .update(leads)
        .set({ status: "converted", convertedClientId: client.id, updatedAt: new Date() })
        .where(eq(leads.id, lead.id));

      await tx.insert(leadActivities).values({
        leadId: lead.id,
        actorUserId: admin.userId,
        activityType: "converted",
        note: `Converted to client ${client.code}.`,
      });

      return client;
    });

    await recordAuditLog({
      actorUserId: admin.userId,
      clientId: result.id,
      action: "lead.converted",
      resourceType: "client",
      resourceId: result.id,
      metadata: { leadId: body.leadId },
    });

    return jsonOk({ client: result }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
