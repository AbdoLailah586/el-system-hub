import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import { clientUsers, users } from "@/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionForUser, setSessionCookie } from "@/lib/auth/session";
import { verifyTotpCode } from "@/lib/auth/totp";
import { decryptSecret } from "@/lib/crypto/encryption";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const hdrs = await headers();
    const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rl = checkRateLimit({ key: `login:${ip}`, maxRequests: 15, windowMs: 60_000 });
    if (!rl.allowed) {
      return jsonError(429, "RATE_LIMITED", "Too many login attempts. Please wait.");
    }

    const body = loginSchema.parse(await req.json());
    const email = body.email.toLowerCase();

    const userRow = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [u] = await tx.select().from(users).where(eq(users.email, email)).limit(1);
      return u ?? null;
    });

    if (!userRow || !userRow.isActive) {
      return jsonError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    const validPassword = await verifyPassword(body.password, userRow.passwordHash);
    if (!validPassword) {
      await recordAuditLog({
        actorUserId: userRow.id,
        action: "auth.login_failed",
        resourceType: "user",
        resourceId: userRow.id,
        ipAddress: ip,
      });
      return jsonError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    let twoFactorVerified = !userRow.twoFactorEnabled;
    if (userRow.twoFactorEnabled) {
      if (!body.totpCode) {
        // Issue a pending-2FA session cookie so user can complete the 2FA step cleanly
        const pending = await createSessionForUser({
          userId: userRow.id,
          twoFactorVerified: false,
          ipAddress: ip,
          userAgent: hdrs.get("user-agent"),
        });
        await setSessionCookie(pending.cookieValue, pending.expiresAt);
        return jsonOk({ requires2fa: true, accountType: userRow.accountType });
      }
      if (!userRow.twoFactorSecretEncrypted) {
        return jsonError(500, "TOTP_MISCONFIGURED", "2FA secret unavailable.");
      }
      const secret = decryptSecret(userRow.twoFactorSecretEncrypted);
      if (!verifyTotpCode(secret, body.totpCode)) {
        return jsonError(401, "INVALID_2FA", "Invalid two-factor authentication code.");
      }
      twoFactorVerified = true;
    }

    const clientMembership = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [m] = await tx
        .select({ clientId: clientUsers.clientId })
        .from(clientUsers)
        .where(eq(clientUsers.userId, userRow.id))
        .limit(1);
      await tx
        .update(users)
        .set({ lastLoginAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, userRow.id));
      return m?.clientId ?? null;
    });

    const session = await createSessionForUser({
      userId: userRow.id,
      activeClientId: clientMembership,
      twoFactorVerified,
      ipAddress: ip,
      userAgent: hdrs.get("user-agent"),
    });
    await setSessionCookie(session.cookieValue, session.expiresAt);

    await recordAuditLog({
      actorUserId: userRow.id,
      clientId: clientMembership,
      action: "auth.login_success",
      resourceType: "session",
      resourceId: session.sessionId,
      ipAddress: ip,
    });

    return jsonOk({
      requires2fa: false,
      accountType: userRow.accountType,
      redirectTo:
        userRow.accountType === "admin" || userRow.accountType === "staff"
          ? "/admin"
          : "/portal",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
