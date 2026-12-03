import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { clients } from "./crm";

export const serviceCategories = pgTable(
  "service_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    descriptionEn: text("description_en").notNull(),
    descriptionAr: text("description_ar").notNull(),
    iconName: text("icon_name").notNull().default("layers"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [uniqueIndex("service_categories_slug_uidx").on(t.slug)]
);

export const services = pgTable(
  "services",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => serviceCategories.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    summaryEn: text("summary_en").notNull(),
    summaryAr: text("summary_ar").notNull(),
    descriptionEn: text("description_en").notNull(),
    descriptionAr: text("description_ar").notNull(),
    benefitsEn: jsonb("benefits_en").$type<string[]>().notNull().default([]),
    benefitsAr: jsonb("benefits_ar").$type<string[]>().notNull().default([]),
    featuresEn: jsonb("features_en").$type<string[]>().notNull().default([]),
    featuresAr: jsonb("features_ar").$type<string[]>().notNull().default([]),
    addonsEn: jsonb("addons_en").$type<string[]>().notNull().default([]),
    addonsAr: jsonb("addons_ar").$type<string[]>().notNull().default([]),
    suitableBusinessEn: jsonb("suitable_business_en").$type<string[]>().notNull().default([]),
    suitableBusinessAr: jsonb("suitable_business_ar").$type<string[]>().notNull().default([]),
    isAddonOnly: boolean("is_addon_only").notNull().default(false),
    baseMonthlyPriceMinor: integer("base_monthly_price_minor").notNull().default(0),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("EGP"),
    isPublic: boolean("is_public").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("services_slug_uidx").on(t.slug),
    index("services_category_idx").on(t.categoryId),
  ]
);

export const packages = pgTable(
  "packages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    descriptionEn: text("description_en").notNull(),
    descriptionAr: text("description_ar").notNull(),
    billingCycle: text("billing_cycle", {
      enum: ["monthly", "annual", "one_time", "custom"],
    })
      .notNull()
      .default("monthly"),
    priceMinor: integer("price_minor"), // Nullable when custom quotation
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("EGP"),
    supportLevelEn: text("support_level_en").notNull().default("Standard SLA"),
    supportLevelAr: text("support_level_ar").notNull().default("دعم قياسي"),
    includesHosting: boolean("includes_hosting").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    isPublic: boolean("is_public").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("packages_slug_uidx").on(t.slug)]
);

export const packageServices = pgTable(
  "package_services",
  {
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    isIncluded: boolean("is_included").notNull().default(true),
    addonPriceMinor: integer("addon_price_minor"),
  },
  (t) => [primaryKey({ columns: [t.packageId, t.serviceId] })]
);

export const packageFeatures = pgTable(
  "package_features",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    labelEn: text("label_en").notNull(),
    labelAr: text("label_ar").notNull(),
    isIncluded: boolean("is_included").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("package_features_pkg_idx").on(t.packageId)]
);

export const packageLimits = pgTable(
  "package_limits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    metricKey: text("metric_key").notNull(),
    labelEn: text("label_en").notNull(),
    labelAr: text("label_ar").notNull(),
    limitValue: integer("limit_value").notNull(), // -1 means unlimited
    unit: text("unit").notNull().default("count"),
  },
  (t) => [uniqueIndex("package_limits_pkg_metric_uidx").on(t.packageId, t.metricKey)]
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    packageId: uuid("package_id").references(() => packages.id, { onDelete: "set null" }),
    customName: text("custom_name"),
    billingCycle: text("billing_cycle", {
      enum: ["monthly", "annual", "one_time", "custom"],
    })
      .notNull()
      .default("monthly"),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("EGP"),
    agreedAmountMinor: integer("agreed_amount_minor").notNull().default(0),
    status: text("status", {
      enum: ["draft", "active", "grace_period", "past_due", "suspended", "cancelled", "expired"],
    })
      .notNull()
      .default("draft"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    renewsAt: timestamp("renews_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    graceEndsAt: timestamp("grace_ends_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    autoRenew: boolean("auto_renew").notNull().default(true),
    customQuotationNotes: text("custom_quotation_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("subscriptions_client_idx").on(t.clientId),
    index("subscriptions_status_idx").on(t.status),
  ]
);

export const subscriptionItems = pgTable(
  "subscription_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => subscriptions.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),
    status: text("status", { enum: ["active", "pending", "disabled"] })
      .notNull()
      .default("active"),
    priceMinor: integer("price_minor").notNull().default(0),
    quantity: integer("quantity").notNull().default(1),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("sub_items_sub_idx").on(t.subscriptionId),
    index("sub_items_client_idx").on(t.clientId),
  ]
);

export const usageLimits = pgTable(
  "usage_limits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => subscriptions.id, { onDelete: "cascade" }),
    metricKey: text("metric_key").notNull(),
    limitValue: integer("limit_value").notNull(),
    warningThresholdPct: integer("warning_threshold_pct").notNull().default(85),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("usage_limits_sub_metric_uidx").on(t.subscriptionId, t.metricKey)]
);

export const usageRecords = pgTable(
  "usage_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => subscriptions.id, { onDelete: "cascade" }),
    metricKey: text("metric_key").notNull(),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    consumedValue: integer("consumed_value").notNull().default(0),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("usage_records_client_metric_idx").on(t.clientId, t.metricKey)]
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id, {
      onDelete: "set null",
    }),
    invoiceNumber: text("invoice_number").notNull(),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("EGP"),
    subtotalMinor: integer("subtotal_minor").notNull().default(0),
    taxMinor: integer("tax_minor").notNull().default(0),
    totalMinor: integer("total_minor").notNull().default(0),
    paidMinor: integer("paid_minor").notNull().default(0),
    status: text("status", {
      enum: ["draft", "issued", "partially_paid", "paid", "overdue", "void", "refunded"],
    })
      .notNull()
      .default("issued"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("invoices_number_uidx").on(t.invoiceNumber),
    index("invoices_client_idx").on(t.clientId),
  ]
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("EGP"),
    method: text("method", {
      enum: ["manual", "bank_transfer", "cash", "paymob", "kashier", "fawry", "stripe"],
    }).notNull(),
    status: text("status", {
      enum: ["pending_verification", "verified", "rejected", "failed", "refunded"],
    })
      .notNull()
      .default("pending_verification"),
    referenceCode: text("reference_code"),
    proofNotes: text("proof_notes"),
    verifiedByUserId: uuid("verified_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("payments_client_idx").on(t.clientId),
    index("payments_invoice_idx").on(t.invoiceId),
  ]
);

export const refunds = pgTable(
  "refunds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("EGP"),
    reason: text("reason").notNull(),
    status: text("status", { enum: ["pending", "completed", "rejected"] })
      .notNull()
      .default("pending"),
    processedByUserId: uuid("processed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("refunds_client_idx").on(t.clientId)]
);
