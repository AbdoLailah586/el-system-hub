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

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull(),
    businessNameEn: text("business_name_en").notNull(),
    businessNameAr: text("business_name_ar").notNull(),
    brandName: text("brand_name").notNull(),
    industry: text("industry").notNull(),
    ownerName: text("owner_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    country: text("country").notNull().default("EG"),
    defaultCurrency: text("default_currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("EGP"),
    status: text("status", { enum: ["onboarding", "active", "suspended", "archived"] })
      .notNull()
      .default("onboarding"),
    technicalNotes: text("technical_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("clients_code_uidx").on(t.code),
    index("clients_status_idx").on(t.status),
  ]
);

export const clientUsers = pgTable(
  "client_users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    portalRole: text("portal_role", { enum: ["owner", "manager", "viewer"] })
      .notNull()
      .default("owner"),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("client_users_pair_uidx").on(t.clientId, t.userId),
    index("client_users_client_idx").on(t.clientId),
  ]
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessName: text("business_name").notNull(),
    contactName: text("contact_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull(),
    industry: text("industry").notNull(),
    requiredServices: jsonb("required_services").$type<string[]>().notNull().default([]),
    estimatedNeed: text("estimated_need"),
    preferredContactMethod: text("preferred_contact_method", {
      enum: ["whatsapp", "phone", "email"],
    })
      .notNull()
      .default("whatsapp"),
    message: text("message").notNull(),
    source: text("source").notNull().default("website_contact"),
    campaignSource: text("campaign_source"),
    status: text("status", {
      enum: [
        "new",
        "contacted",
        "qualified",
        "proposal_sent",
        "negotiation",
        "converted",
        "lost",
      ],
    })
      .notNull()
      .default("new"),
    followUpAt: timestamp("follow_up_at", { withTimezone: true }),
    assignedUserId: uuid("assigned_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    convertedClientId: uuid("converted_client_id").references(() => clients.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("leads_status_idx").on(t.status)]
);

export const leadActivities = pgTable(
  "lead_activities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    activityType: text("activity_type").notNull(),
    note: text("note").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("lead_activities_lead_idx").on(t.leadId)]
);

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    ticketNumber: text("ticket_number").notNull(),
    subject: text("subject").notNull(),
    category: text("category").notNull().default("general"),
    priority: text("priority", { enum: ["low", "medium", "high", "urgent"] })
      .notNull()
      .default("medium"),
    status: text("status", {
      enum: ["open", "in_progress", "waiting_client", "resolved", "closed"],
    })
      .notNull()
      .default("open"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    assignedUserId: uuid("assigned_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("support_tickets_number_uidx").on(t.ticketNumber),
    index("support_tickets_client_idx").on(t.clientId),
  ]
);

export const ticketMessages = pgTable(
  "ticket_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTickets.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    senderUserId: uuid("sender_user_id").references(() => users.id, { onDelete: "set null" }),
    isInternalNote: boolean("is_internal_note").notNull().default(false),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("ticket_messages_ticket_idx").on(t.ticketId),
    index("ticket_messages_client_idx").on(t.clientId),
  ]
);

export const faqs = pgTable("faqs", {
  id: uuid("id").defaultRandom().primaryKey(),
  category: text("category").notNull().default("general"),
  questionEn: text("question_en").notNull(),
  questionAr: text("question_ar").notNull(),
  answerEn: text("answer_en").notNull(),
  answerAr: text("answer_ar").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
