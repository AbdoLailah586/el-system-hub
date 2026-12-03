import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import { integrations, messageLogs, storeCustomers } from "@/db/schema";
import { decryptSecret } from "@/lib/crypto/encryption";
import { enqueueOutboxJob } from "@/lib/outbox";

export type IntegrationProviderKey =
  | "whatsapp_cloud"
  | "meta_graph"
  | "google_analytics"
  | "google_search_console"
  | "google_merchant"
  | "github"
  | "vercel"
  | "paymob"
  | "kashier"
  | "fawry"
  | "stripe";

export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const provided = signatureHeader.slice("sha256=".length);
  const expected = crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyMetaWebhookChallenge(params: {
  mode: string | null;
  token: string | null;
  challenge: string | null;
  expectedVerifyToken?: string;
}): { ok: boolean; challenge?: string } {
  const expected = params.expectedVerifyToken || process.env.WHATSAPP_VERIFY_TOKEN;
  if (!expected) return { ok: false };
  if (params.mode === "subscribe" && params.token === expected && params.challenge) {
    return { ok: true, challenge: params.challenge };
  }
  return { ok: false };
}

export async function dispatchWhatsAppTemplate(params: {
  clientId: string;
  toPhone: string;
  eventKey: string;
  templateName: string;
  languageCode?: string;
  bodyVariables?: string[];
  requireMarketingConsent?: boolean;
}) {
  const prep = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [integration] = await tx
      .select()
      .from(integrations)
      .where(
        and(eq(integrations.clientId, params.clientId), eq(integrations.provider, "whatsapp_cloud"))
      )
      .limit(1);

    if (params.requireMarketingConsent) {
      const [customer] = await tx
        .select()
        .from(storeCustomers)
        .where(
          and(eq(storeCustomers.clientId, params.clientId), eq(storeCustomers.phone, params.toPhone))
        )
        .limit(1);

      if (!customer || !customer.whatsappConsent) {
        const [skipped] = await tx
          .insert(messageLogs)
          .values({
            clientId: params.clientId,
            integrationId: integration?.id ?? null,
            provider: "whatsapp_cloud",
            recipient: params.toPhone,
            eventKey: params.eventKey,
            templateName: params.templateName,
            deliveryStatus: "skipped_no_consent",
            errorMessage: "Customer has not granted WhatsApp marketing consent.",
          })
          .returning();
        return { earlyReturn: { dispatched: false, status: skipped.deliveryStatus, logId: skipped.id } };
      }
    }

    const phoneNumberId =
      (integration?.config?.phoneNumberId as string | undefined) ||
      process.env.WHATSAPP_PHONE_NUMBER_ID;
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

    if (!integration || integration.status !== "connected" || !phoneNumberId || !accessToken) {
      const [logged] = await tx
        .insert(messageLogs)
        .values({
          clientId: params.clientId,
          integrationId: integration?.id ?? null,
          provider: "whatsapp_cloud",
          recipient: params.toPhone,
          eventKey: params.eventKey,
          templateName: params.templateName,
          deliveryStatus: "failed",
          errorMessage:
            "WhatsApp Cloud API credentials are awaiting configuration or verification.",
        })
        .returning();
      return { earlyReturn: { dispatched: false, status: "awaiting_credentials", logId: logged.id } };
    }

    return { earlyReturn: null, integrationId: integration.id, phoneNumberId, accessToken };
  });

  if (prep.earlyReturn) {
    return prep.earlyReturn;
  }

  const apiVersion = process.env.WHATSAPP_API_VERSION || "v21.0";
  const endpoint = `https://graph.facebook.com/${apiVersion}/${prep.phoneNumberId}/messages`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${prep.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: params.toPhone,
        type: "template",
        template: {
          name: params.templateName,
          language: { code: params.languageCode ?? "ar" },
          ...(params.bodyVariables?.length
            ? {
                components: [
                  {
                    type: "body",
                    parameters: params.bodyVariables.map((text) => ({ type: "text", text })),
                  },
                ],
              }
            : {}),
        },
      }),
    });

    const json = (await res.json()) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(json.error?.message || `Meta API HTTP ${res.status}`);
    }

    const logged = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [row] = await tx
        .insert(messageLogs)
        .values({
          clientId: params.clientId,
          integrationId: prep.integrationId,
          provider: "whatsapp_cloud",
          recipient: params.toPhone,
          eventKey: params.eventKey,
          templateName: params.templateName,
          externalMessageId: json.messages?.[0]?.id ?? null,
          deliveryStatus: "sent",
        })
        .returning();
      return row;
    });

    return { dispatched: true, status: "sent", logId: logged.id };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "WhatsApp dispatch failure";
    const logged = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [row] = await tx
        .insert(messageLogs)
        .values({
          clientId: params.clientId,
          integrationId: prep.integrationId,
          provider: "whatsapp_cloud",
          recipient: params.toPhone,
          eventKey: params.eventKey,
          templateName: params.templateName,
          deliveryStatus: "failed",
          errorMessage: msg,
        })
        .returning();
      return row;
    });

    await enqueueOutboxJob({
      jobType: "whatsapp.retry_message",
      clientId: params.clientId,
      payload: { messageLogId: logged.id, ...params },
    });

    return { dispatched: false, status: "failed", logId: logged.id, error: msg };
  }
}

export async function verifyIntegrationCredentials(params: {
  provider: IntegrationProviderKey;
  accountIdentifier?: string;
  encryptedSecret?: string;
}): Promise<{ verified: boolean; status: "connected" | "awaiting_credentials" | "error"; message: string }> {
  const token = params.encryptedSecret ? decryptSecret(params.encryptedSecret) : undefined;

  if (params.provider === "github") {
    const ghToken = token || process.env.GITHUB_TOKEN;
    if (!params.accountIdentifier) {
      return { verified: false, status: "awaiting_credentials", message: "Repository owner/name required." };
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${params.accountIdentifier}`, {
        headers: {
          Accept: "application/vnd.github+json",
          ...(ghToken ? { Authorization: `Bearer ${ghToken}` } : {}),
        },
      });
      if (!res.ok) {
        return { verified: false, status: "error", message: `GitHub returned HTTP ${res.status}` };
      }
      return { verified: true, status: "connected", message: "Repository verified via GitHub API." };
    } catch (err) {
      return {
        verified: false,
        status: "error",
        message: err instanceof Error ? err.message : "GitHub verification failed",
      };
    }
  }

  if (params.provider === "vercel") {
    const vcToken = token || process.env.VERCEL_TOKEN;
    if (!vcToken || !params.accountIdentifier) {
      return {
        verified: false,
        status: "awaiting_credentials",
        message: "VERCEL_TOKEN and project ID are required.",
      };
    }
    try {
      const res = await fetch(`https://api.vercel.com/v9/projects/${params.accountIdentifier}`, {
        headers: { Authorization: `Bearer ${vcToken}` },
      });
      if (!res.ok) {
        return { verified: false, status: "error", message: `Vercel returned HTTP ${res.status}` };
      }
      return { verified: true, status: "connected", message: "Vercel project verified." };
    } catch (err) {
      return {
        verified: false,
        status: "error",
        message: err instanceof Error ? err.message : "Vercel verification failed",
      };
    }
  }

  // WhatsApp, Meta, Google, and Payment gateways require valid credentials before claiming connected.
  if (!token) {
    return {
      verified: false,
      status: "awaiting_credentials",
      message: `Awaiting verified API credentials for ${params.provider}.`,
    };
  }

  return {
    verified: false,
    status: "awaiting_credentials",
    message: `Credentials stored encrypted; complete provider OAuth/webhook verification for ${params.provider}.`,
  };
}

export interface PaymentAdapterInfo {
  provider: "paymob" | "kashier" | "fawry" | "stripe";
  displayNameEn: string;
  displayNameAr: string;
  supportedCurrencies: string[];
  configuredInEnv: boolean;
}

export function listPaymentGatewayAdapters(): PaymentAdapterInfo[] {
  return [
    {
      provider: "paymob",
      displayNameEn: "Paymob Egypt (Cards, Meeza, Wallets)",
      displayNameAr: "باي موب مصر (بطاقات، ميزة، محافظ)",
      supportedCurrencies: ["EGP", "SAR", "AED"],
      configuredInEnv: Boolean(process.env.PAYMOB_API_KEY && process.env.PAYMOB_HMAC_SECRET),
    },
    {
      provider: "kashier",
      displayNameEn: "Kashier Payments",
      displayNameAr: "كاشير للمدفوعات",
      supportedCurrencies: ["EGP", "USD"],
      configuredInEnv: Boolean(process.env.KASHIER_API_KEY && process.env.KASHIER_SECRET_KEY),
    },
    {
      provider: "fawry",
      displayNameEn: "Fawry Pay (Cash Reference & Cards)",
      displayNameAr: "فوري باي (كود دفع فوري وبطاقات)",
      supportedCurrencies: ["EGP"],
      configuredInEnv: Boolean(process.env.FAWRY_MERCHANT_CODE && process.env.FAWRY_SECURITY_KEY),
    },
    {
      provider: "stripe",
      displayNameEn: "Stripe Global Payments",
      displayNameAr: "سترايب للمدفوعات الدولية",
      supportedCurrencies: ["USD", "AED", "SAR", "EGP"],
      configuredInEnv: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET),
    },
  ];
}
