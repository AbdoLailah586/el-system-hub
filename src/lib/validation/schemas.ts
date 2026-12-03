import { z } from "zod";

export const currencySchema = z.enum(["EGP", "SAR", "AED", "USD"]);
export const billingCycleSchema = z.enum(["monthly", "annual", "one_time", "custom"]);

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  totpCode: z.string().optional(),
});

export const consultationLeadSchema = z.object({
  businessName: z.string().trim().min(2).max(160),
  contactName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(32),
  email: z.string().trim().email().max(160),
  industry: z.string().trim().min(2).max(120),
  requiredServices: z.array(z.string().trim().min(1)).default([]),
  estimatedNeed: z.string().trim().max(240).optional().default(""),
  preferredContactMethod: z.enum(["whatsapp", "phone", "email"]).default("whatsapp"),
  message: z.string().trim().min(10).max(3000),
  campaignSource: z.string().trim().max(120).optional(),
  turnstileToken: z.string().optional(),
  honeypot: z.string().max(0).optional(),
});

export const createClientSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[a-zA-Z0-9_-]+$/),
  businessNameEn: z.string().trim().min(2).max(160),
  businessNameAr: z.string().trim().min(2).max(160),
  brandName: z.string().trim().min(2).max(120),
  industry: z.string().trim().min(2).max(120),
  ownerName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(32),
  country: z.string().trim().min(2).max(4).default("EG"),
  defaultCurrency: currencySchema.default("EGP"),
  status: z.enum(["onboarding", "active", "suspended", "archived"]).default("onboarding"),
  technicalNotes: z.string().max(4000).optional(),
});

export const createServiceSchema = z.object({
  categoryId: z.string().uuid(),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  nameEn: z.string().trim().min(2).max(160),
  nameAr: z.string().trim().min(2).max(160),
  summaryEn: z.string().trim().min(5).max(400),
  summaryAr: z.string().trim().min(5).max(400),
  descriptionEn: z.string().trim().min(5).max(4000),
  descriptionAr: z.string().trim().min(5).max(4000),
  benefitsEn: z.array(z.string()).default([]),
  benefitsAr: z.array(z.string()).default([]),
  featuresEn: z.array(z.string()).default([]),
  featuresAr: z.array(z.string()).default([]),
  isAddonOnly: z.boolean().default(false),
  baseMonthlyPriceMinor: z.number().int().min(0).default(0),
  currency: currencySchema.default("EGP"),
  isPublic: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const createPackageSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  nameEn: z.string().trim().min(2).max(160),
  nameAr: z.string().trim().min(2).max(160),
  descriptionEn: z.string().trim().min(5).max(2000),
  descriptionAr: z.string().trim().min(5).max(2000),
  billingCycle: billingCycleSchema,
  priceMinor: z.number().int().min(0).nullable(),
  currency: currencySchema.default("EGP"),
  supportLevelEn: z.string().trim().min(2).max(120).default("Business SLA"),
  supportLevelAr: z.string().trim().min(2).max(120).default("دعم الأعمال"),
  includesHosting: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isPublic: z.boolean().default(true),
  isActive: z.boolean().default(true),
  serviceIds: z.array(z.string().uuid()).default([]),
  limits: z
    .array(
      z.object({
        metricKey: z.string().min(1),
        labelEn: z.string().min(1),
        labelAr: z.string().min(1),
        limitValue: z.number().int().min(-1),
        unit: z.string().default("count"),
      })
    )
    .default([]),
});

export const createSubscriptionSchema = z.object({
  clientId: z.string().uuid(),
  packageId: z.string().uuid().nullable().optional(),
  customName: z.string().max(160).optional(),
  billingCycle: billingCycleSchema,
  currency: currencySchema.default("EGP"),
  agreedAmountMinor: z.number().int().min(0),
  status: z
    .enum(["draft", "active", "grace_period", "past_due", "suspended", "cancelled", "expired"])
    .default("active"),
  startsAt: z.string().datetime().optional(),
  autoRenew: z.boolean().default(true),
  customQuotationNotes: z.string().max(2000).optional(),
  addonServiceIds: z.array(z.string().uuid()).default([]),
});

export const recordPaymentSchema = z.object({
  clientId: z.string().uuid(),
  invoiceId: z.string().uuid(),
  amountMinor: z.number().int().positive(),
  currency: currencySchema.default("EGP"),
  method: z.enum(["manual", "bank_transfer", "cash", "paymob", "kashier", "fawry", "stripe"]),
  referenceCode: z.string().max(120).optional(),
  proofNotes: z.string().max(1000).optional(),
});

export const createTicketSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  category: z.string().trim().min(2).max(60).default("general"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  body: z.string().trim().min(5).max(4000),
});
