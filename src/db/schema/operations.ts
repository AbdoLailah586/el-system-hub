import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { clients } from "./crm";

export const storeCategories = pgTable(
  "store_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    parentId: uuid("parent_id"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [
    uniqueIndex("store_cats_client_slug_uidx").on(t.clientId, t.slug),
    index("store_cats_client_idx").on(t.clientId),
  ]
);

export const storeProducts = pgTable(
  "store_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => storeCategories.id, {
      onDelete: "set null",
    }),
    skuPrefix: text("sku_prefix").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    descriptionEn: text("description_en"),
    descriptionAr: text("description_ar"),
    deviceFamily: text("device_family"), // e.g. "iPhone 17 Pro Max"
    connectorType: text("connector_type"), // e.g. "USB-C" vs "Lightning"
    attributes: jsonb("attributes").$type<Record<string, string>>().notNull().default({}),
    basePriceMinor: integer("base_price_minor").notNull().default(0),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("EGP"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("store_products_client_idx").on(t.clientId)]
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => storeProducts.id, { onDelete: "cascade" }),
    sku: text("sku").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    variantAttributes: jsonb("variant_attributes").$type<Record<string, string>>().default({}),
    priceMinor: integer("price_minor").notNull(),
    stockQuantity: integer("stock_quantity").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("product_variants_client_sku_uidx").on(t.clientId, t.sku),
    index("product_variants_product_idx").on(t.productId),
  ]
);

export const productCompatibilities = pgTable(
  "product_compatibilities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    sourceProductId: uuid("source_product_id")
      .notNull()
      .references(() => storeProducts.id, { onDelete: "cascade" }),
    targetProductId: uuid("target_product_id")
      .notNull()
      .references(() => storeProducts.id, { onDelete: "cascade" }),
    requiredConnector: text("required_connector"),
    ruleType: text("rule_type", { enum: ["compatible", "incompatible"] })
      .notNull()
      .default("compatible"),
    reasonEn: text("reason_en"),
    reasonAr: text("reason_ar"),
  },
  (t) => [index("compat_client_source_idx").on(t.clientId, t.sourceProductId)]
);

export const storeCustomers = pgTable(
  "store_customers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    registeredAt: timestamp("registered_at", { withTimezone: true }).defaultNow().notNull(),
    totalOrders: integer("total_orders").notNull().default(0),
    totalSpentMinor: integer("total_spent_minor").notNull().default(0),
    averageOrderMinor: integer("average_order_minor").notNull().default(0),
    preferredCategories: jsonb("preferred_categories").$type<string[]>().notNull().default([]),
    ownedDeviceTags: jsonb("owned_device_tags").$type<string[]>().notNull().default([]),
    segment: text("segment", { enum: ["new", "returning", "vip", "at_risk"] })
      .notNull()
      .default("new"),
    marketingConsent: boolean("marketing_consent").notNull().default(false),
    whatsappConsent: boolean("whatsapp_consent").notNull().default(false),
    notes: text("notes"),
    lastOrderAt: timestamp("last_order_at", { withTimezone: true }),
    lastInteractionAt: timestamp("last_interaction_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("store_customers_client_phone_uidx").on(t.clientId, t.phone),
    index("store_customers_client_idx").on(t.clientId),
  ]
);

export const storeOrders = pgTable(
  "store_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => storeCustomers.id, { onDelete: "restrict" }),
    orderNumber: text("order_number").notNull(),
    status: text("status", {
      enum: [
        "pending",
        "confirmed",
        "preparing",
        "ready_for_shipping",
        "shipped",
        "delivered",
        "cancelled",
        "returned",
      ],
    })
      .notNull()
      .default("pending"),
    paymentMethod: text("payment_method").notNull().default("cod"),
    paymentStatus: text("payment_status", { enum: ["pending", "paid", "failed", "refunded"] })
      .notNull()
      .default("pending"),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("EGP"),
    subtotalMinor: integer("subtotal_minor").notNull().default(0),
    shippingMinor: integer("shipping_minor").notNull().default(0),
    discountMinor: integer("discount_minor").notNull().default(0),
    totalMinor: integer("total_minor").notNull().default(0),
    shippingAddress: jsonb("shipping_address").$type<Record<string, string>>().default({}),
    externalStoreRef: text("external_store_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("store_orders_client_number_uidx").on(t.clientId, t.orderNumber),
    index("store_orders_client_status_idx").on(t.clientId, t.status),
  ]
);

export const storeOrderItems = pgTable(
  "store_order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => storeOrders.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => storeProducts.id, { onDelete: "set null" }),
    variantId: uuid("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
    sku: text("sku").notNull(),
    titleSnapshot: text("title_snapshot").notNull(),
    quantity: integer("quantity").notNull(),
    unitPriceMinor: integer("unit_price_minor").notNull(),
    lineTotalMinor: integer("line_total_minor").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)]
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => storeOrders.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    actorType: text("actor_type", {
      enum: ["system", "admin", "client", "customer", "webhook"],
    })
      .notNull()
      .default("system"),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("order_history_order_idx").on(t.orderId)]
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    movementType: text("movement_type", {
      enum: ["purchase", "sale", "adjustment", "return", "stocktake"],
    }).notNull(),
    quantityDelta: integer("quantity_delta").notNull(),
    balanceAfter: integer("balance_after").notNull(),
    referenceId: text("reference_id"),
    note: text("note"),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("stock_movements_variant_idx").on(t.variantId)]
);

export const loyaltyAccounts = pgTable(
  "loyalty_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => storeCustomers.id, { onDelete: "cascade" }),
    pointsBalance: integer("points_balance").notNull().default(0),
    lifetimeEarned: integer("lifetime_earned").notNull().default(0),
    tier: text("tier", { enum: ["bronze", "silver", "gold", "platinum"] })
      .notNull()
      .default("bronze"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("loyalty_client_cust_uidx").on(t.clientId, t.customerId)]
);

export const loyaltyTransactions = pgTable(
  "loyalty_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => loyaltyAccounts.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    txType: text("tx_type", { enum: ["earn", "bonus", "redeem", "expire", "referral"] }).notNull(),
    pointsDelta: integer("points_delta").notNull(),
    balanceAfter: integer("balance_after").notNull(),
    referenceId: text("reference_id"),
    note: text("note"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("loyalty_tx_account_idx").on(t.accountId)]
);
