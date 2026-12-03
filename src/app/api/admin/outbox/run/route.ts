import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { processDueOutboxJobs } from "@/lib/outbox";
import { dispatchWhatsAppTemplate } from "@/modules/integrations/providers";

export async function POST() {
  try {
    await assertSameOriginRequest();
    await requireAdmin("audit.read");
    const result = await processDueOutboxJobs({
      "lead.new_notification": async () => {},
      "whatsapp.order_event": async () => {},
      "whatsapp.retry_message": async (job) => {
        const p = job.payload as {
          clientId?: string;
          toPhone?: string;
          eventKey?: string;
          templateName?: string;
        };
        if (p.clientId && p.toPhone && p.eventKey && p.templateName) {
          await dispatchWhatsAppTemplate({
            clientId: p.clientId,
            toPhone: p.toPhone,
            eventKey: p.eventKey,
            templateName: p.templateName,
          });
        }
      },
    });
    return jsonOk(result);
  } catch (err) {
    return handleApiError(err);
  }
}
