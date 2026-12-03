import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import {
  integrations,
  messageLogs,
  notificationRules,
  secretReferences,
  whatsappTemplates,
} from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { encryptSecret, maskSecret } from "@/lib/crypto/encryption";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";
import {
  listPaymentGatewayAdapters,
  verifyIntegrationCredentials,
} from "@/modules/integrations/providers";

const integrationActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("upsert_integration"),
    clientId: z.string().uuid(),
    provider: z.enum([
      "whatsapp_cloud",
      "meta_graph",
      "google_analytics",
      "google_search_console",
      "google_merchant",
      "github",
      "vercel",
      "paymob",
      "kashier",
      "fawry",
      "stripe",
    ]),
    accountIdentifier: z.string().optional(),
    secretPlaintext: z.string().optional(),
    config: z.record(z.unknown()).default({}),
  }),
  z.object({
    action: z.literal("toggle_notification_rule"),
    clientId: z.string().uuid(),
    eventKey: z.string().min(2),
    recipientType: z.enum(["merchant", "customer", "prep_team", "admin"]),
    channel: z.enum(["whatsapp", "email", "in_app"]).default("whatsapp"),
    isEnabled: z.boolean(),
  }),
  z.object({
    action: z.literal("save_whatsapp_template"),
    clientId: z.string().uuid(),
    templateName: z.string().min(2).max(120),
    languageCode: z.string().default("ar"),
    category: z.enum(["UTILITY", "MARKETING", "AUTHENTICATION"]).default("UTILITY"),
    bodyText: z.string().min(5).max(1500),
  }),
]);

export async function GET() {
  try {
    await requireAdmin("integrations.write");
    const data = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [intRows, ruleRows, tplRows, logRows] = await Promise.all([
        tx.select().from(integrations).orderBy(desc(integrations.updatedAt)),
        tx.select().from(notificationRules),
        tx.select().from(whatsappTemplates),
        tx.select().from(messageLogs).orderBy(desc(messageLogs.createdAt)).limit(50),
      ]);
      return {
        integrations: intRows,
        rules: ruleRows,
        templates: tplRows,
        messageLogs: logRows,
        paymentAdapters: listPaymentGatewayAdapters(),
      };
    });
    return jsonOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("integrations.write");
    const body = integrationActionSchema.parse(await req.json());

    if (body.action === "upsert_integration") {
      let encryptedPayload: string | undefined;
      let secretRefId: string | null = null;

      if (body.secretPlaintext) {
        encryptedPayload = encryptSecret(body.secretPlaintext);
      }

      const verifyRes = await verifyIntegrationCredentials({
        provider: body.provider,
        accountIdentifier: body.accountIdentifier,
        encryptedSecret: encryptedPayload,
      });

      const saved = await withTenantContext({ bypassRls: true }, async (tx) => {
        if (encryptedPayload && body.secretPlaintext) {
          const [sec] = await tx
            .insert(secretReferences)
            .values({
              clientId: body.clientId,
              label: `integration:${body.provider}`,
              provider: body.provider,
              encryptedPayload,
              maskedHint: maskSecret(body.secretPlaintext),
              createdByUserId: admin.userId,
            })
            .returning({ id: secretReferences.id });
          secretRefId = sec.id;
        }

        const [existing] = await tx
          .select()
          .from(integrations)
          .where(
            and(
              eq(integrations.clientId, body.clientId),
              eq(integrations.provider, body.provider)
            )
          )
          .limit(1);

        if (existing) {
          const [upd] = await tx
            .update(integrations)
            .set({
              status: verifyRes.status,
              accountIdentifier: body.accountIdentifier ?? existing.accountIdentifier,
              config: body.config,
              ...(secretRefId ? { secretRefId } : {}),
              lastVerifiedAt: verifyRes.verified ? new Date() : existing.lastVerifiedAt,
              lastError: verifyRes.verified ? null : verifyRes.message,
              updatedAt: new Date(),
            })
            .where(eq(integrations.id, existing.id))
            .returning();
          return upd;
        }

        const [ins] = await tx
          .insert(integrations)
          .values({
            clientId: body.clientId,
            provider: body.provider,
            status: verifyRes.status,
            accountIdentifier: body.accountIdentifier ?? null,
            config: body.config,
            secretRefId,
            lastVerifiedAt: verifyRes.verified ? new Date() : null,
            lastError: verifyRes.verified ? null : verifyRes.message,
          })
          .returning();
        return ins;
      });

      await recordAuditLog({
        actorUserId: admin.userId,
        clientId: body.clientId,
        action: "integration.updated",
        resourceType: "integration",
        resourceId: saved.id,
        metadata: { provider: body.provider, status: saved.status },
      });

      return jsonOk({ integration: saved, verification: verifyRes });
    }

    if (body.action === "toggle_notification_rule") {
      const rule = await withTenantContext({ bypassRls: true }, async (tx) => {
        const [existing] = await tx
          .select()
          .from(notificationRules)
          .where(
            and(
              eq(notificationRules.clientId, body.clientId),
              eq(notificationRules.eventKey, body.eventKey),
              eq(notificationRules.recipientType, body.recipientType)
            )
          )
          .limit(1);

        if (existing) {
          const [upd] = await tx
            .update(notificationRules)
            .set({ isEnabled: body.isEnabled, channel: body.channel, updatedAt: new Date() })
            .where(eq(notificationRules.id, existing.id))
            .returning();
          return upd;
        }

        const [ins] = await tx
          .insert(notificationRules)
          .values({
            clientId: body.clientId,
            eventKey: body.eventKey,
            recipientType: body.recipientType,
            channel: body.channel,
            isEnabled: body.isEnabled,
          })
          .returning();
        return ins;
      });

      return jsonOk({ rule });
    }

    const tpl = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [row] = await tx
        .insert(whatsappTemplates)
        .values({
          clientId: body.clientId,
          templateName: body.templateName,
          languageCode: body.languageCode,
          category: body.category,
          bodyText: body.bodyText,
          approvalStatus: "draft",
        })
        .returning();
      return row;
    });
    return jsonOk({ template: tpl }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
