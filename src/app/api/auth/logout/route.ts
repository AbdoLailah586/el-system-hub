import { eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import { sessions } from "@/db/schema";
import { clearSessionCookie, getCurrentAuthContext } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";

export async function POST() {
  try {
    const auth = await getCurrentAuthContext();
    if (auth) {
      await withTenantContext({ bypassRls: true }, async (tx) => {
        await tx.delete(sessions).where(eq(sessions.id, auth.sessionId));
      });
    }
    await clearSessionCookie();
    return jsonOk({ loggedOut: true });
  } catch (err) {
    return handleApiError(err);
  }
}
