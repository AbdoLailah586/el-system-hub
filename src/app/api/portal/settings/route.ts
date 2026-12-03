import { eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { users } from "@/db/schema";
import { assertSameOriginRequest, requireClientAccess } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";

const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(32).optional(),
  preferredLocale: z.enum(["en", "ar"]).optional(),
});

export async function PATCH(req: Request) {
  try {
    await assertSameOriginRequest();
    const { auth } = await requireClientAccess();
    const body = schema.parse(await req.json());

    const updated = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [u] = await tx
        .update(users)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(users.id, auth.userId))
        .returning({
          id: users.id,
          name: users.name,
          phone: users.phone,
          preferredLocale: users.preferredLocale,
        });
      return u;
    });

    return jsonOk({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
