import { headers } from "next/headers";
import { withTenantContext } from "@/db";
import { leadActivities, leads } from "@/db/schema";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { createNotification, enqueueOutboxJob } from "@/lib/outbox";
import { checkRateLimit, verifyTurnstileToken } from "@/lib/rate-limit";
import { consultationLeadSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const hdrs = await headers();
    const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rl = checkRateLimit({ key: `lead:${ip}`, maxRequests: 6, windowMs: 60_000 });
    if (!rl.allowed) {
      return jsonError(429, "RATE_LIMITED", "Too many requests. Please try again shortly.");
    }

    const body = consultationLeadSchema.parse(await req.json());
    if (body.honeypot && body.honeypot.length > 0) {
      return jsonError(400, "SPAM_DETECTED", "Submission rejected.");
    }

    const turnstile = await verifyTurnstileToken({ token: body.turnstileToken, ip });
    if (!turnstile.ok) {
      return jsonError(400, "SPAM_VERIFICATION_FAILED", turnstile.reason || "Verification failed.");
    }

    const created = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [lead] = await tx
        .insert(leads)
        .values({
          businessName: body.businessName,
          contactName: body.contactName,
          phone: body.phone,
          email: body.email.toLowerCase(),
          industry: body.industry,
          requiredServices: body.requiredServices,
          estimatedNeed: body.estimatedNeed || null,
          preferredContactMethod: body.preferredContactMethod,
          message: body.message,
          source: "website_consultation",
          campaignSource: body.campaignSource ?? null,
          status: "new",
        })
        .returning();

      await tx.insert(leadActivities).values({
        leadId: lead.id,
        activityType: "lead_created",
        note: `Submitted via public consultation form (${body.preferredContactMethod}).`,
      });

      return lead;
    });

    await createNotification({
      audience: "admin",
      severity: "info",
      titleEn: `New Consultation Lead: ${created.businessName}`,
      titleAr: `طلب استشارة جديد: ${created.businessName}`,
      bodyEn: `${created.contactName} (${created.industry}) requested consultation via ${created.preferredContactMethod}.`,
      bodyAr: `تقدم ${created.contactName} (${created.industry}) بطلب استشارة عبر ${created.preferredContactMethod}.`,
      linkUrl: "/admin/leads",
    });

    await enqueueOutboxJob({
      jobType: "lead.new_notification",
      payload: { leadId: created.id, businessName: created.businessName },
      idempotencyKey: `lead:${created.id}`,
    });

    return jsonOk({ leadId: created.id, status: created.status }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
