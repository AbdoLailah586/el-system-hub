import { jsonError } from "@/lib/http";
import { listPaymentGatewayAdapters } from "@/modules/integrations/providers";

export async function POST(
  _req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const adapters = listPaymentGatewayAdapters();
  const match = adapters.find((a) => a.provider === provider);

  if (!match) {
    return jsonError(404, "UNKNOWN_PROVIDER", "Unsupported payment gateway adapter.");
  }
  if (!match.configuredInEnv) {
    return jsonError(
      503,
      "PAYMENT_PROVIDER_AWAITING_CREDENTIALS",
      `Payment adapter "${provider}" is awaiting gateway credentials and webhook secret configuration.`
    );
  }

  return jsonError(
    501,
    "WEBHOOK_VERIFICATION_PENDING",
    `Verify signed webhook signature payload for ${provider} once live merchant keys are supplied.`
  );
}
