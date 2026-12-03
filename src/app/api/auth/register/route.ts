import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { clients, clientUsers, roles, userRoles, users } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSessionForUser, setSessionCookie } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { createNotification, recordAuditLog } from "@/lib/outbox";
import { checkRateLimit } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(32),
  password: z.string().min(10).max(128),
  businessName: z.string().trim().min(2).max(160),
  industry: z.string().trim().min(2).max(120).default("E-commerce"),
  preferredLocale: z.enum(["en", "ar"]).default("en"),
});

export async function POST(req: Request) {
  try {
    const hdrs = await headers();
    const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rl = checkRateLimit({ key: `register:${ip}`, maxRequests: 8, windowMs: 60_000 });
    if (!rl.allowed) {
      return jsonError(429, "RATE_LIMITED", "Too many registration attempts.");
    }

    const body = registerSchema.parse(await req.json());
    const email = body.email.toLowerCase();
    const passwordHash = await hashPassword(body.password);

    const created = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (existing) {
        throw new Error("An account with this email already exists.");
      }

      const [user] = await tx
        .insert(users)
        .values({
          email,
          name: body.name,
          phone: body.phone,
          passwordHash,
          accountType: "client",
          preferredLocale: body.preferredLocale,
          isActive: true,
        })
        .returning();

      const slugBase = body.businessName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 20) || "client";
      const code = `${slugBase}-${Date.now().toString(36).slice(-4)}`;

      const [client] = await tx
        .insert(clients)
        .values({
          code,
          businessNameEn: body.businessName,
          businessNameAr: body.businessName,
          brandName: body.businessName,
          industry: body.industry,
          ownerName: body.name,
          email,
          phone: body.phone,
          status: "onboarding",
          defaultCurrency: "EGP",
        })
        .returning();

      await tx.insert(clientUsers).values({
        clientId: client.id,
        userId: user.id,
        portalRole: "owner",
        isPrimary: true,
      });

      const [ownerRole] = await tx
        .select({ id: roles.id })
        .from(roles)
        .where(eq(roles.key, "client_owner"))
        .limit(1);
      if (ownerRole) {
        await tx.insert(userRoles).values({ userId: user.id, roleId: ownerRole.id }).onConflictDoNothing();
      }

      return { user, client };
    });

    const session = await createSessionForUser({
      userId: created.user.id,
      activeClientId: created.client.id,
      twoFactorVerified: true,
      ipAddress: ip,
      userAgent: hdrs.get("user-agent"),
    });
    await setSessionCookie(session.cookieValue, session.expiresAt);

    await recordAuditLog({
      actorUserId: created.user.id,
      clientId: created.client.id,
      action: "client.registered",
      resourceType: "client",
      resourceId: created.client.id,
    });

    await createNotification({
      clientId: created.client.id,
      audience: "admin",
      severity: "info",
      titleEn: `New client onboarded: ${created.client.brandName}`,
      titleAr: `انضمام عميل جديد: ${created.client.brandName}`,
      bodyEn: `${created.user.name} activated a Client Portal workspace.`,
      bodyAr: `قام ${created.user.name} بتفعيل مساحة عمل جديدة في بوابة العميل.`,
      linkUrl: `/admin/clients/${created.client.id}`,
    });

    return jsonOk({ redirectTo: "/portal", clientId: created.client.id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
