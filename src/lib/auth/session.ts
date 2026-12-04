import crypto from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { and, eq, gt, inArray } from "drizzle-orm";
import { getDb, withTenantContext } from "@/db";
import {
  clientUsers,
  permissions,
  rolePermissions,
  roles,
  sessions,
  userRoles,
  users,
} from "@/db/schema";
import { generateOpaqueToken, sha256Hex } from "@/lib/crypto/encryption";
import { hasPermission, type PermissionKey } from "./rbac";

export const SESSION_COOKIE_NAME = "esh_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface AuthenticatedContext {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  accountType: "admin" | "staff" | "client";
  preferredLocale: "en" | "ar";
  twoFactorEnabled: boolean;
  twoFactorVerified: boolean;
  activeClientId: string | null;
  clientIds: string[];
  roles: string[];
  permissions: string[];
}

function signToken(rawToken: string): string {
  const secret = process.env.AUTH_SECRET || "dev-ephemeral-secret-override-in-prod";
  const sig = crypto.createHmac("sha256", secret).update(rawToken).digest("base64url");
  return `${rawToken}.${sig}`;
}

function verifySignedToken(cookieValue: string): string | null {
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return null;
  const [rawToken, sig] = parts;
  const secret = process.env.AUTH_SECRET || "dev-ephemeral-secret-override-in-prod";
  const expected = crypto.createHmac("sha256", secret).update(rawToken).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  return rawToken;
}

export async function createSessionForUser(params: {
  userId: string;
  activeClientId?: string | null;
  twoFactorVerified: boolean;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ cookieValue: string; sessionId: string; expiresAt: Date }> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const db = getDb();
  const [created] = await db
    .insert(sessions)
    .values({
      tokenHash,
      userId: params.userId,
      activeClientId: params.activeClientId ?? null,
      twoFactorVerified: params.twoFactorVerified,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
      expiresAt,
    })
    .returning({ id: sessions.id });

  return {
    cookieValue: signToken(rawToken),
    sessionId: created.id,
    expiresAt,
  };
}

export async function setSessionCookie(cookieValue: string, expiresAt: Date): Promise<void> {
  const hdrs = await headers();
  const isHttps =
    hdrs.get("x-forwarded-proto") === "https" ||
    (process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? false);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function resolveAuthContextFromToken(
  cookieValue: string | undefined
): Promise<AuthenticatedContext | null> {
  if (!cookieValue) return null;
  const rawToken = verifySignedToken(cookieValue);
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);

  return withTenantContext({ bypassRls: true }, async (tx) => {
    const [sessionRow] = await tx
      .select({
        sessionId: sessions.id,
        userId: sessions.userId,
        activeClientId: sessions.activeClientId,
        twoFactorVerified: sessions.twoFactorVerified,
        expiresAt: sessions.expiresAt,
        email: users.email,
        name: users.name,
        accountType: users.accountType,
        isActive: users.isActive,
        preferredLocale: users.preferredLocale,
        twoFactorEnabled: users.twoFactorEnabled,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
      .limit(1);

    if (!sessionRow || !sessionRow.isActive) {
      return null;
    }

    const roleRows = await tx
      .select({ roleKey: roles.key, roleId: roles.id })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, sessionRow.userId));

    const roleIds = roleRows.map((r) => r.roleId);
    const [permRows, membershipRows] = await Promise.all([
      roleIds.length > 0
        ? tx
            .select({ key: permissions.key })
            .from(rolePermissions)
            .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
            .where(inArray(rolePermissions.roleId, roleIds))
        : Promise.resolve([]),
      tx
        .select({ clientId: clientUsers.clientId })
        .from(clientUsers)
        .where(eq(clientUsers.userId, sessionRow.userId)),
    ]);

    const permSet = new Set(permRows.map((p) => p.key));

    const clientIds = membershipRows.map((m) => m.clientId);
    const activeClientId =
      sessionRow.activeClientId && clientIds.includes(sessionRow.activeClientId)
        ? sessionRow.activeClientId
        : clientIds[0] ?? null;

    return {
      sessionId: sessionRow.sessionId,
      userId: sessionRow.userId,
      email: sessionRow.email,
      name: sessionRow.name,
      accountType: sessionRow.accountType,
      preferredLocale: sessionRow.preferredLocale,
      twoFactorEnabled: sessionRow.twoFactorEnabled,
      twoFactorVerified: sessionRow.twoFactorVerified,
      activeClientId,
      clientIds,
      roles: roleRows.map((r) => r.roleKey),
      permissions: Array.from(permSet),
    };
  });
}

export const getCurrentAuthContext = cache(async (): Promise<AuthenticatedContext | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return resolveAuthContextFromToken(token);
});

export class AuthError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function requireAdmin(requiredPermission?: PermissionKey): Promise<AuthenticatedContext> {
  const ctx = await getCurrentAuthContext();
  if (!ctx) {
    throw new AuthError(401, "UNAUTHORIZED", "Authentication required.");
  }
  if (ctx.accountType !== "admin" && ctx.accountType !== "staff") {
    throw new AuthError(403, "FORBIDDEN", "Administrator privileges required.");
  }
  if (ctx.twoFactorEnabled && !ctx.twoFactorVerified) {
    throw new AuthError(403, "TWO_FACTOR_REQUIRED", "Two-factor verification required.");
  }
  if (requiredPermission && !hasPermission(ctx.permissions, requiredPermission)) {
    throw new AuthError(403, "MISSING_PERMISSION", `Missing permission: ${requiredPermission}`);
  }
  return ctx;
}

export async function requireClientAccess(
  requestedClientId?: string | null
): Promise<{ auth: AuthenticatedContext; clientId: string }> {
  const ctx = await getCurrentAuthContext();
  if (!ctx) {
    throw new AuthError(401, "UNAUTHORIZED", "Authentication required.");
  }
  if (ctx.accountType === "admin" || ctx.accountType === "staff") {
    if (ctx.twoFactorEnabled && !ctx.twoFactorVerified) {
      throw new AuthError(403, "TWO_FACTOR_REQUIRED", "2FA verification required.");
    }
    const targetClientId = requestedClientId || ctx.activeClientId;
    if (!targetClientId) {
      throw new AuthError(400, "CLIENT_REQUIRED", "Target clientId is required.");
    }
    return { auth: ctx, clientId: targetClientId };
  }

  // Strictly enforce session-bound tenant isolation for client users.
  const effectiveClientId = ctx.activeClientId;
  if (!effectiveClientId) {
    throw new AuthError(403, "NO_CLIENT_WORKSPACE", "No client workspace assigned to this account.");
  }
  if (requestedClientId && requestedClientId !== effectiveClientId) {
    throw new AuthError(403, "TENANT_ISOLATION_VIOLATION", "Cross-tenant access is forbidden.");
  }
  return { auth: ctx, clientId: effectiveClientId };
}

export async function assertSameOriginRequest(): Promise<void> {
  const hdrs = await headers();
  const origin = hdrs.get("origin");
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host");
  if (!origin || !host) return;
  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      throw new AuthError(403, "CSRF_MISMATCH", "Cross-origin mutation rejected.");
    }
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError(403, "CSRF_INVALID", "Malformed origin header.");
  }
}
