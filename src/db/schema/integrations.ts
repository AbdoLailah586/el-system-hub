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
import { secretReferences } from "./auth";
import { clients, leads } from "./crm";

export const integrations = pgTable(
  "integrations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    provider: text("provider", {
      enum: [
        "whatsapp_cloud",
        "meta_graph",
        "google_analytics",
        "google_search_console",
        "google_merchant",
        "github",
        "vercel",
        "paymob",
        "kashier",
        "fawry",
        "stripe",
      ],
    }).notNull(),
    status: text("status", {
      enum: [
        "not_configured",
        "awaiting_credentials",
        "pending_verification",
        "connected",
        "error",
        "disconnected",
      ],
    })
      .notNull()
      .default("awaiting_credentials"),
    accountIdentifier: text("account_identifier"),
    scopes: jsonb("scopes").$type<string[]>().notNull().default([]),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    secretRefId: uuid("secret_ref_id").references(() => secretReferences.id, {
      onDelete: "set null",
    }),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("integrations_client_provider_uidx").on(t.clientId, t.provider)]
);

export const whatsappTemplates = pgTable(
  "whatsapp_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    integrationId: uuid("integration_id").references(() => integrations.id, {
      onDelete: "set null",
    }),
    templateName: text("template_name").notNull(),
    languageCode: text("language_code").notNull().default("ar"),
    category: text("category", { enum: ["UTILITY", "MARKETING", "AUTHENTICATION"] })
      .notNull()
      .default("UTILITY"),
    bodyText: text("body_text").notNull(),
    approvalStatus: text("approval_status", {
      enum: ["draft", "pending_meta", "approved", "rejected"],
    })
      .notNull()
      .default("draft"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("wa_templates_client_idx").on(t.clientId)]
);

export const notificationRules = pgTable(
  "notification_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    eventKey: text("event_key").notNull(),
    recipientType: text("recipient_type", {
      enum: ["merchant", "customer", "prep_team", "admin"],
    }).notNull(),
    channel: text("channel", { enum: ["whatsapp", "email", "in_app"] })
      .notNull()
      .default("whatsapp"),
    templateId: uuid("template_id").references(() => whatsappTemplates.id, {
      onDelete: "set null",
    }),
    isEnabled: boolean("is_enabled").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("notif_rules_client_event_rec_uidx").on(t.clientId, t.eventKey, t.recipientType)]
);

export const messageLogs = pgTable(
  "message_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    integrationId: uuid("integration_id").references(() => integrations.id, {
      onDelete: "set null",
    }),
    provider: text("provider").notNull().default("whatsapp_cloud"),
    recipient: text("recipient").notNull(),
    eventKey: text("event_key").notNull(),
    templateName: text("template_name"),
    externalMessageId: text("external_message_id"),
    deliveryStatus: text("delivery_status", {
      enum: ["queued", "sent", "delivered", "read", "failed", "skipped_no_consent"],
    })
      .notNull()
      .default("queued"),
    retryCount: integer("retry_count").notNull().default(0),
    errorMessage: text("error_message"),
    payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("message_logs_client_idx").on(t.clientId)]
);

export const marketingEvents = pgTable(
  "marketing_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: ["meta", "google", "storefront"] }).notNull(),
    campaignId: text("campaign_id"),
    campaignName: text("campaign_name"),
    eventName: text("event_name").notNull(),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    orderId: text("order_id"),
    valueMinor: integer("value_minor").default(0),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] }).default("EGP"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("marketing_events_client_idx").on(t.clientId)]
);
