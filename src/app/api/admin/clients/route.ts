import { desc, eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import { clients } from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";
import { createClientSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    await requireAdmin("clients.read");
    const rows = await withTenantContext({ bypassRls: true }, (tx) =>
      tx.select().from(clients).orderBy(desc(clients.createdAt))
    );
    return jsonOk({ clients: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("clients.write");
    const body = createClientSchema.parse(await req.json());

    const created = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [existing] = await tx
        .select({ id: clients.id })
        .from(clients)
        .where(eq(clients.code, body.code))
        .limit(1);
      if (existing) {
        throw new Error(`Client code "${body.code}" already exists.`);
      }
      const [row] = await tx
        .insert(clients)
        .values({
          ...body,
          email: body.email.toLowerCase(),
        })
        .returning();
      return row;
    });

    await recordAuditLog({
      actorUserId: admin.userId,
      clientId: created.id,
      action: "client.created",
      resourceType: "client",
      resourceId: created.id,
      metadata: { code: created.code, brandName: created.brandName },
    });

    return jsonOk({ client: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
