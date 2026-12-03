import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { integrations, secretReferences } from "@/db/schema";
import { assertSameOriginRequest, requireClientAccess } from "@/lib/auth/session";
import { encryptSecret, maskSecret } from "@/lib/crypto/encryption";
import { handleApiError, jsonOk } from "@/lib/http";
import { verifyIntegrationCredentials } from "@/modules/integrations/providers";

const portalConnectSchema = z.object({
  provider: z.enum([
    "whatsapp_cloud",
    "meta_graph",
    "google_analytics",
    "google_search_console",
    "google_merchant",
  ]),
  accountIdentifier: z.string().min(2).max(180),
  secretPlaintext: z.string().optional(),
});

export async function GET(req: Request) {
  try {
    const requestedClientId = new URL(req.url).searchParams.get("clientId");
    const { clientId } = await requireClientAccess(requestedClientId);

    const rows = await withTenantContext({ clientId }, (tx) =>
      tx.select().from(integrations).where(eq(integrations.clientId, clientId))
    );

    return jsonOk({ integrations: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const body = await req.json();
    const { auth, clientId } = await requireClientAccess(body?.clientId);
    const parsed = portalConnectSchema.parse(body);

    const encrypted = parsed.secretPlaintext ? encryptSecret(parsed.secretPlaintext) : undefined;
    const verification = await verifyIntegrationCredentials({
      provider: parsed.provider,
      accountIdentifier: parsed.accountIdentifier,
      encryptedSecret: encrypted,
    });

    const saved = await withTenantContext({ bypassRls: true }, async (tx) => {
      let secretRefId: string | null = null;
      if (encrypted && parsed.secretPlaintext) {
        const [sec] = await tx
          .insert(secretReferences)
          .values({
            clientId,
            label: `portal:${parsed.provider}`,
            provider: parsed.provider,
            encryptedPayload: encrypted,
            maskedHint: maskSecret(parsed.secretPlaintext),
            createdByUserId: auth.userId,
          })
          .returning({ id: secretReferences.id });
        secretRefId = sec.id;
      }

      const [existing] = await tx
        .select()
        .from(integrations)
        .where(and(eq(integrations.clientId, clientId), eq(integrations.provider, parsed.provider)))
        .limit(1);

      if (existing) {
        const [upd] = await tx
          .update(integrations)
          .set({
            accountIdentifier: parsed.accountIdentifier,
            status: verification.status,
            ...(secretRefId ? { secretRefId } : {}),
            lastError: verification.verified ? null : verification.message,
            updatedAt: new Date(),
          })
          .where(eq(integrations.id, existing.id))
          .returning();
        return upd;
      }

      const [ins] = await tx
        .insert(integrations)
        .values({
          clientId,
          provider: parsed.provider,
          accountIdentifier: parsed.accountIdentifier,
          status: verification.status,
          secretRefId,
          lastError: verification.verified ? null : verification.message,
        })
        .returning();
      return ins;
    });

    return jsonOk({ integration: saved, verification });
  } catch (err) {
    return handleApiError(err);
  }
}
