import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { packageLimits, packageServices, subscriptionItems, subscriptions, usageLimits } from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";
import { computeRenewalDates } from "@/modules/billing/engine";
import { createSubscriptionSchema } from "@/lib/validation/schemas";

const statusUpdateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum([
    "draft",
    "active",
    "grace_period",
    "past_due",
    "suspended",
    "cancelled",
    "expired",
  ]),
});

export async function GET() {
  try {
    await requireAdmin("billing.read");
    const rows = await withTenantContext({ bypassRls: true }, (tx) =>
      tx.select().from(subscriptions).orderBy(desc(subscriptions.createdAt))
    );
    return jsonOk({ subscriptions: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("billing.write");
    const body = createSubscriptionSchema.parse(await req.json());

    const startsAt = body.startsAt ? new Date(body.startsAt) : new Date();
    const { renewsAt, expiresAt, graceEndsAt } = computeRenewalDates(startsAt, body.billingCycle);

    const created = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [sub] = await tx
        .insert(subscriptions)
        .values({
          clientId: body.clientId,
          packageId: body.packageId ?? null,
          customName: body.customName ?? null,
          billingCycle: body.billingCycle,
          currency: body.currency,
          agreedAmountMinor: body.agreedAmountMinor,
          status: body.status,
          startsAt,
          renewsAt,
          expiresAt,
          graceEndsAt,
          autoRenew: body.autoRenew,
          customQuotationNotes: body.customQuotationNotes ?? null,
        })
        .returning();

      const serviceIds = new Set(body.addonServiceIds);
      if (body.packageId) {
        const pkgSvcs = await tx
          .select()
          .from(packageServices)
          .where(eq(packageServices.packageId, body.packageId));
        for (const ps of pkgSvcs) {
          if (ps.isIncluded) serviceIds.add(ps.serviceId);
        }

        const pkgLimits = await tx
          .select()
          .from(packageLimits)
          .where(eq(packageLimits.packageId, body.packageId));
        for (const lim of pkgLimits) {
          await tx.insert(usageLimits).values({
            clientId: body.clientId,
            subscriptionId: sub.id,
            metricKey: lim.metricKey,
            limitValue: lim.limitValue,
          });
        }
      }

      for (const serviceId of serviceIds) {
        await tx.insert(subscriptionItems).values({
          subscriptionId: sub.id,
          clientId: body.clientId,
          serviceId,
          status: "active",
          priceMinor: 0,
        });
      }

      return sub;
    });

    await recordAuditLog({
      actorUserId: admin.userId,
      clientId: body.clientId,
      action: "subscription.created",
      resourceType: "subscription",
      resourceId: created.id,
      metadata: { billingCycle: created.billingCycle, agreedAmountMinor: created.agreedAmountMinor },
    });

    return jsonOk({ subscription: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("billing.write");
    const body = statusUpdateSchema.parse(await req.json());

    const updated = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [row] = await tx
        .update(subscriptions)
        .set({
          status: body.status,
          ...(body.status === "cancelled" ? { cancelledAt: new Date() } : {}),
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.id, body.id))
        .returning();
      return row;
    });

    await recordAuditLog({
      actorUserId: admin.userId,
      clientId: updated?.clientId ?? null,
      action: "subscription.status_updated",
      resourceType: "subscription",
      resourceId: body.id,
      metadata: { status: body.status },
    });

    return jsonOk({ subscription: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
