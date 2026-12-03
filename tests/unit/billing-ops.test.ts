import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  calculateMrrByCurrency,
  calculateSubscriptionTotalMinor,
  computeInvoiceStatus,
  computeRenewalDates,
} from "@/modules/billing/engine";
import { evaluateUsageThresholds } from "@/modules/monitoring/engine";
import {
  canTransitionOrderStatus,
  filterCompatibilityAwareRecommendations,
  resolveLoyaltyTier,
} from "@/modules/operations/engine";
import {
  verifyMetaWebhookChallenge,
  verifyMetaWebhookSignature,
} from "@/modules/integrations/providers";
import { auditLocales } from "../../scripts/check-i18n";

describe("Billing, Operations Intelligence, Monitoring, WhatsApp & i18n Parity", () => {
  it("computes subscription totals, MRR, renewals, and invoice states accurately", () => {
    expect(
      calculateSubscriptionTotalMinor(350_000, [
        { priceMinor: 100_000, quantity: 2 },
      ])
    ).toBe(550_000);

    const mrr = calculateMrrByCurrency([
      { status: "active", billingCycle: "monthly", agreedAmountMinor: 300_000, currency: "EGP" },
      { status: "active", billingCycle: "annual", agreedAmountMinor: 1_200_000, currency: "EGP" },
      { status: "active", billingCycle: "one_time", agreedAmountMinor: 900_000, currency: "EGP" },
      { status: "cancelled", billingCycle: "monthly", agreedAmountMinor: 500_000, currency: "EGP" },
    ]);
    expect(mrr.EGP).toBe(400_000);

    const start = new Date("2026-01-15T00:00:00Z");
    const monthly = computeRenewalDates(start, "monthly");
    expect(monthly.renewsAt?.toISOString().startsWith("2026-02-15")).toBe(true);
    expect(computeRenewalDates(start, "one_time").renewsAt).toBeNull();

    expect(
      computeInvoiceStatus({
        totalMinor: 100_000,
        paidMinor: 50_000,
        dueAt: new Date("2026-01-01T00:00:00Z"),
        currentStatus: "issued",
        now: new Date("2026-02-01T00:00:00Z"),
      })
    ).toBe("partially_paid");

    expect(
      computeInvoiceStatus({
        totalMinor: 100_000,
        paidMinor: 100_000,
        dueAt: new Date("2026-01-01T00:00:00Z"),
        currentStatus: "issued",
      })
    ).toBe("paid");
  });

  it("enforces order state machine transitions", () => {
    expect(canTransitionOrderStatus("pending", "confirmed")).toBe(true);
    expect(canTransitionOrderStatus("pending", "delivered")).toBe(false);
    expect(canTransitionOrderStatus("cancelled", "shipped")).toBe(false);
    expect(canTransitionOrderStatus("shipped", "delivered")).toBe(true);
  });

  it("recommends only compatible USB-C accessories for iPhone 17 Pro Max owners", () => {
    const recommendations = filterCompatibilityAwareRecommendations({
      ownedDevices: [
        { productId: "dev-iphone-17-pm", deviceFamily: "iPhone 17 Pro Max", connectorType: "USB-C" },
      ],
      candidates: [
        {
          id: "acc-usbc-cable",
          nameEn: "Braided USB-C 60W Cable",
          nameAr: "كابل USB-C مجدول",
          connectorType: "USB-C",
          inStock: true,
          isActive: true,
        },
        {
          id: "acc-lightning-cable",
          nameEn: "Legacy Lightning Cable",
          nameAr: "كابل لايتنينج قديم",
          connectorType: "Lightning",
          inStock: true,
          isActive: true,
        },
        {
          id: "acc-usbc-oos",
          nameEn: "Out of Stock USB-C Dock",
          nameAr: "قاعدة شحن غير متوفرة",
          connectorType: "USB-C",
          inStock: false,
          isActive: true,
        },
      ],
      rules: [
        {
          sourceProductId: "dev-iphone-17-pm",
          targetProductId: "acc-usbc-cable",
          ruleType: "compatible",
        },
        {
          sourceProductId: "dev-iphone-17-pm",
          targetProductId: "acc-lightning-cable",
          ruleType: "incompatible",
        },
      ],
    });

    expect(recommendations.map((r) => r.id)).toEqual(["acc-usbc-cable"]);
    expect(resolveLoyaltyTier(8_000)).toBe("gold");
  });

  it("evaluates Neon DB 50/70/85/95% alert thresholds accurately", () => {
    const res85 = evaluateUsageThresholds({
      storageUsedBytes: 450_000_000,
      computeSecondsUsed: 1000,
      activeConnections: 10,
      estimatedCostMinor: 0,
      storageQuotaBytes: 500_000_000,
      computeHoursQuota: 100,
      maxConnectionsQuota: 100,
      monthlyBudgetMinor: 1000,
      thresholds: { t50: true, t70: true, t85: true, t95: true },
    });
    expect(res85.storagePct).toBe(90);
    expect(res85.triggeredLevel).toBe(85);
  });

  it("verifies WhatsApp Meta webhook challenge & HMAC-SHA256 signatures", () => {
    const challenge = verifyMetaWebhookChallenge({
      mode: "subscribe",
      token: "my_verify_token",
      challenge: "123456",
      expectedVerifyToken: "my_verify_token",
    });
    expect(challenge).toEqual({ ok: true, challenge: "123456" });

    const body = JSON.stringify({ entry: [] });
    const secret = "meta_app_secret_test";
    const sig = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
    expect(verifyMetaWebhookSignature(body, sig, secret)).toBe(true);
    expect(verifyMetaWebhookSignature(body, "sha256=deadbeef", secret)).toBe(false);
  });

  it("maintains 100% Arabic/English translation parity", () => {
    const audit = auditLocales();
    expect(audit.errors).toEqual([]);
    expect(audit.ok).toBe(true);
  });
});
