import { eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { sessions, users } from "@/db/schema";
import { getCurrentAuthContext } from "@/lib/auth/session";
import {
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpSecret,
  verifyTotpCode,
} from "@/lib/auth/totp";
import { decryptSecret, encryptSecret } from "@/lib/crypto/encryption";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("enable"), secret: z.string().min(16), code: z.string().length(6) }),
  z.object({ action: z.literal("verify_login"), code: z.string().length(6) }),
  z.object({ action: z.literal("disable"), code: z.string().length(6) }),
]);

export async function GET() {
  try {
    const auth = await getCurrentAuthContext();
    if (!auth) {
      return jsonError(401, "UNAUTHORIZED", "Authentication required.");
    }
    const secret = generateTotpSecret();
    const otpauthUri = buildOtpAuthUri({ email: auth.email, secret });
    return jsonOk({ secret, otpauthUri, twoFactorEnabled: auth.twoFactorEnabled });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const auth = await getCurrentAuthContext();
    if (!auth) {
      return jsonError(401, "UNAUTHORIZED", "Authentication required.");
    }

    const body = actionSchema.parse(await req.json());

    if (body.action === "enable") {
      if (!verifyTotpCode(body.secret, body.code)) {
        return jsonError(400, "INVALID_2FA", "Verification code does not match.");
      }
      const recoveryCodes = generateRecoveryCodes(8);
      const encryptedSecret = encryptSecret(body.secret);
      const encryptedRecovery = encryptSecret(JSON.stringify(recoveryCodes));

      await withTenantContext({ bypassRls: true }, async (tx) => {
        await tx
          .update(users)
          .set({
            twoFactorEnabled: true,
            twoFactorSecretEncrypted: encryptedSecret,
            twoFactorRecoveryEncrypted: encryptedRecovery,
            updatedAt: new Date(),
          })
          .where(eq(users.id, auth.userId));

        await tx
          .update(sessions)
          .set({ twoFactorVerified: true })
          .where(eq(sessions.id, auth.sessionId));
      });

      await recordAuditLog({
        actorUserId: auth.userId,
        action: "auth.2fa_enabled",
        resourceType: "user",
        resourceId: auth.userId,
      });

      return jsonOk({ twoFactorEnabled: true, recoveryCodes });
    }

    if (body.action === "verify_login") {
      const userRow = await withTenantContext({ bypassRls: true }, async (tx) => {
        const [u] = await tx.select().from(users).where(eq(users.id, auth.userId)).limit(1);
        return u ?? null;
      });
      if (!userRow?.twoFactorSecretEncrypted) {
        return jsonError(400, "2FA_NOT_ENABLED", "2FA is not configured for this account.");
      }
      const secret = decryptSecret(userRow.twoFactorSecretEncrypted);
      if (!verifyTotpCode(secret, body.code)) {
        return jsonError(401, "INVALID_2FA", "Invalid verification code.");
      }

      await withTenantContext({ bypassRls: true }, async (tx) => {
        await tx
          .update(sessions)
          .set({ twoFactorVerified: true })
          .where(eq(sessions.id, auth.sessionId));
      });

      return jsonOk({
        verified: true,
        redirectTo:
          auth.accountType === "admin" || auth.accountType === "staff" ? "/admin" : "/portal",
      });
    }

    // disable
    const userRow = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [u] = await tx.select().from(users).where(eq(users.id, auth.userId)).limit(1);
      return u ?? null;
    });
    if (!userRow?.twoFactorSecretEncrypted) {
      return jsonError(400, "2FA_NOT_ENABLED", "2FA is already disabled.");
    }
    const secret = decryptSecret(userRow.twoFactorSecretEncrypted);
    if (!verifyTotpCode(secret, body.code)) {
      return jsonError(401, "INVALID_2FA", "Invalid verification code.");
    }

    await withTenantContext({ bypassRls: true }, async (tx) => {
      await tx
        .update(users)
        .set({
          twoFactorEnabled: false,
          twoFactorSecretEncrypted: null,
          twoFactorRecoveryEncrypted: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, auth.userId));
    });

    await recordAuditLog({
      actorUserId: auth.userId,
      action: "auth.2fa_disabled",
      resourceType: "user",
      resourceId: auth.userId,
    });

    return jsonOk({ twoFactorEnabled: false });
  } catch (err) {
    return handleApiError(err);
  }
}
