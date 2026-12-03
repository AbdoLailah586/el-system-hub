import { eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import { messageLogs } from "@/db/schema";
import { jsonError, jsonOk } from "@/lib/http";
import {
  verifyMetaWebhookChallenge,
  verifyMetaWebhookSignature,
} from "@/modules/integrations/providers";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const res = verifyMetaWebhookChallenge({
    mode: url.searchParams.get("hub.mode"),
    token: url.searchParams.get("hub.verify_token"),
    challenge: url.searchParams.get("hub.challenge"),
  });

  if (!res.ok || !res.challenge) {
    return new Response("Forbidden", { status: 403 });
  }
  return new Response(res.challenge, { status: 200 });
}

export async function POST(req: Request) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    return jsonError(503, "WEBHOOK_UNCONFIGURED", "WHATSAPP_APP_SECRET is not configured.");
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  if (!verifyMetaWebhookSignature(rawBody, signature, appSecret)) {
    return jsonError(401, "INVALID_SIGNATURE", "Webhook signature verification failed.");
  }

  const payload = JSON.parse(rawBody) as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          statuses?: Array<{ id?: string; status?: string }>;
        };
      }>;
    }>;
  };

  let updatedStatuses = 0;
  await withTenantContext({ bypassRls: true }, async (tx) => {
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const st of change.value?.statuses ?? []) {
          if (!st.id || !st.status) continue;
          const mapped =
            st.status === "delivered" || st.status === "read" || st.status === "sent"
              ? st.status
              : st.status === "failed"
              ? "failed"
              : null;
          if (!mapped) continue;

          await tx
            .update(messageLogs)
            .set({ deliveryStatus: mapped, updatedAt: new Date() })
            .where(eq(messageLogs.externalMessageId, st.id));
          updatedStatuses += 1;
        }
      }
    }
  });

  return jsonOk({ received: true, updatedStatuses });
}
