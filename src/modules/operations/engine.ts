import { and, eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import {
  loyaltyAccounts,
  loyaltyTransactions,
  orderStatusHistory,
  productVariants,
  stockMovements,
  storeOrders,
} from "@/db/schema";
import { createNotification, enqueueOutboxJob } from "@/lib/outbox";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready_for_shipping"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export const ORDER_ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready_for_shipping", "cancelled"],
  ready_for_shipping: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export async function transitionStoreOrderStatus(params: {
  clientId: string;
  orderId: string;
  toStatus: OrderStatus;
  actorType: "system" | "admin" | "client" | "customer" | "webhook";
  actorUserId?: string | null;
  note?: string;
}) {
  const updated = await withTenantContext({ clientId: params.clientId }, async (tx) => {
    const [order] = await tx
      .select()
      .from(storeOrders)
      .where(and(eq(storeOrders.id, params.orderId), eq(storeOrders.clientId, params.clientId)))
      .limit(1);

    if (!order) {
      throw new Error("Order not found in tenant workspace.");
    }
    const current = order.status as OrderStatus;
    if (!canTransitionOrderStatus(current, params.toStatus)) {
      throw new Error(`Invalid order transition from ${current} to ${params.toStatus}`);
    }

    await tx
      .update(storeOrders)
      .set({ status: params.toStatus, updatedAt: new Date() })
      .where(eq(storeOrders.id, order.id));

    await tx.insert(orderStatusHistory).values({
      orderId: order.id,
      clientId: params.clientId,
      fromStatus: current,
      toStatus: params.toStatus,
      actorType: params.actorType,
      actorUserId: params.actorUserId ?? null,
      note: params.note ?? null,
    });

    return { orderNumber: order.orderNumber, fromStatus: current, toStatus: params.toStatus };
  });

  await enqueueOutboxJob({
    jobType: "whatsapp.order_event",
    clientId: params.clientId,
    payload: {
      orderId: params.orderId,
      orderNumber: updated.orderNumber,
      eventKey: `order.${params.toStatus}`,
    },
    idempotencyKey: `order:${params.orderId}:${params.toStatus}`,
  });

  return updated;
}

export async function adjustVariantStock(params: {
  clientId: string;
  variantId: string;
  quantityDelta: number;
  movementType: "purchase" | "sale" | "adjustment" | "return" | "stocktake";
  referenceId?: string;
  note?: string;
  actorUserId?: string | null;
}): Promise<{ balanceAfter: number; lowStockTriggered: boolean }> {
  const result = await withTenantContext({ clientId: params.clientId }, async (tx) => {
    const [variant] = await tx
      .select()
      .from(productVariants)
      .where(
        and(eq(productVariants.id, params.variantId), eq(productVariants.clientId, params.clientId))
      )
      .limit(1);

    if (!variant) {
      throw new Error("Product variant not found.");
    }

    const nextBalance = variant.stockQuantity + params.quantityDelta;
    if (nextBalance < 0) {
      throw new Error(
        `Insufficient stock for SKU ${variant.sku}: available=${variant.stockQuantity}, delta=${params.quantityDelta}`
      );
    }

    await tx
      .update(productVariants)
      .set({ stockQuantity: nextBalance, updatedAt: new Date() })
      .where(eq(productVariants.id, variant.id));

    await tx.insert(stockMovements).values({
      clientId: params.clientId,
      variantId: variant.id,
      movementType: params.movementType,
      quantityDelta: params.quantityDelta,
      balanceAfter: nextBalance,
      referenceId: params.referenceId ?? null,
      note: params.note ?? null,
      actorUserId: params.actorUserId ?? null,
    });

    return {
      sku: variant.sku,
      balanceAfter: nextBalance,
      lowStockTriggered: nextBalance <= variant.lowStockThreshold,
    };
  });

  if (result.lowStockTriggered) {
    await createNotification({
      clientId: params.clientId,
      audience: "client",
      severity: "warning",
      titleEn: `Low stock alert: SKU ${result.sku}`,
      titleAr: `تنبيه انخفاض المخزون: ${result.sku}`,
      bodyEn: `Remaining quantity is ${result.balanceAfter}. Consider restocking.`,
      bodyAr: `الكمية المتبقية ${result.balanceAfter}. يرجى إعادة التوريد.`,
      linkUrl: "/portal/operations",
    });
  }

  return { balanceAfter: result.balanceAfter, lowStockTriggered: result.lowStockTriggered };
}

export interface ProductCandidate {
  id: string;
  nameEn: string;
  nameAr: string;
  categorySlug?: string;
  connectorType?: string | null;
  deviceFamily?: string | null;
  inStock: boolean;
  isActive: boolean;
}

export interface CompatibilityRule {
  sourceProductId: string;
  targetProductId: string;
  requiredConnector?: string | null;
  ruleType: "compatible" | "incompatible";
}

/**
 * Context-aware recommendation engine:
 * Example: Customer owns an iPhone 17 Pro Max (USB-C). Compatible USB-C accessories
 * are prioritized while Lightning / explicitly incompatible accessories are excluded.
 */
export function filterCompatibilityAwareRecommendations(params: {
  ownedDevices: Array<{ productId?: string; deviceFamily?: string; connectorType?: string }>;
  candidates: ProductCandidate[];
  rules: CompatibilityRule[];
}): ProductCandidate[] {
  const ownedIds = new Set(params.ownedDevices.map((d) => d.productId).filter(Boolean) as string[]);
  const ownedConnectors = new Set(
    params.ownedDevices.map((d) => d.connectorType?.toLowerCase()).filter(Boolean) as string[]
  );

  const blockedTargetIds = new Set<string>();
  const explicitlyCompatibleIds = new Set<string>();

  for (const rule of params.rules) {
    if (!ownedIds.has(rule.sourceProductId)) continue;
    if (rule.ruleType === "incompatible") {
      blockedTargetIds.add(rule.targetProductId);
    } else if (rule.ruleType === "compatible") {
      explicitlyCompatibleIds.add(rule.targetProductId);
    }
  }

  return params.candidates
    .filter((item) => {
      if (!item.isActive || !item.inStock) return false;
      if (ownedIds.has(item.id)) return false;
      if (blockedTargetIds.has(item.id)) return false;

      // Enforce connector compatibility when customer owns typed connector devices
      if (ownedConnectors.size > 0 && item.connectorType) {
        const itemConn = item.connectorType.toLowerCase();
        if (!ownedConnectors.has(itemConn) && !explicitlyCompatibleIds.has(item.id)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      const aBoost = explicitlyCompatibleIds.has(a.id) ? 1 : 0;
      const bBoost = explicitlyCompatibleIds.has(b.id) ? 1 : 0;
      return bBoost - aBoost;
    });
}

export function resolveLoyaltyTier(lifetimeEarned: number): "bronze" | "silver" | "gold" | "platinum" {
  if (lifetimeEarned >= 20_000) return "platinum";
  if (lifetimeEarned >= 7_500) return "gold";
  if (lifetimeEarned >= 2_000) return "silver";
  return "bronze";
}

export async function applyLoyaltyTransaction(params: {
  clientId: string;
  customerId: string;
  txType: "earn" | "bonus" | "redeem" | "expire" | "referral";
  pointsDelta: number;
  referenceId?: string;
  note?: string;
}): Promise<{ balanceAfter: number; tier: string }> {
  return withTenantContext({ clientId: params.clientId }, async (tx) => {
    let [account] = await tx
      .select()
      .from(loyaltyAccounts)
      .where(
        and(
          eq(loyaltyAccounts.clientId, params.clientId),
          eq(loyaltyAccounts.customerId, params.customerId)
        )
      )
      .limit(1);

    if (!account) {
      [account] = await tx
        .insert(loyaltyAccounts)
        .values({
          clientId: params.clientId,
          customerId: params.customerId,
          pointsBalance: 0,
          lifetimeEarned: 0,
          tier: "bronze",
        })
        .returning();
    }

    const signedDelta =
      params.txType === "redeem" || params.txType === "expire"
        ? -Math.abs(params.pointsDelta)
        : Math.abs(params.pointsDelta);

    const balanceAfter = account.pointsBalance + signedDelta;
    if (balanceAfter < 0) {
      throw new Error("Insufficient loyalty points balance for redemption.");
    }

    const lifetimeEarned =
      signedDelta > 0 ? account.lifetimeEarned + signedDelta : account.lifetimeEarned;
    const tier = resolveLoyaltyTier(lifetimeEarned);

    await tx
      .update(loyaltyAccounts)
      .set({ pointsBalance: balanceAfter, lifetimeEarned, tier, updatedAt: new Date() })
      .where(eq(loyaltyAccounts.id, account.id));

    await tx.insert(loyaltyTransactions).values({
      accountId: account.id,
      clientId: params.clientId,
      txType: params.txType,
      pointsDelta: signedDelta,
      balanceAfter,
      referenceId: params.referenceId ?? null,
      note: params.note ?? null,
    });

    return { balanceAfter, tier };
  });
}
