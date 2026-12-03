import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  bigint,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { secretReferences } from "./auth";
import { clients } from "./crm";

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    descriptionEn: text("description_en").notNull(),
    descriptionAr: text("description_ar").notNull(),
    projectType: text("project_type", {
      enum: ["custom_ecommerce", "automation_suite", "crm_portal", "full_ecosystem"],
    })
      .notNull()
      .default("custom_ecommerce"),
    industry: text("industry").notNull().default("retail"),
    status: text("status", {
      enum: ["discovery", "in_development", "staging", "live", "maintenance", "archived"],
    })
      .notNull()
      .default("discovery"),
    githubRepo: text("github_repo"),
    devUrl: text("dev_url"),
    prodUrl: text("prod_url"),
    hostingProvider: text("hosting_provider").default("vercel"),
    startDate: timestamp("start_date", { withTimezone: true }),
    deliveryDate: timestamp("delivery_date", { withTimezone: true }),
    technologies: jsonb("technologies").$type<string[]>().notNull().default([]),
    coverImageUrl: text("cover_image_url"),
    logoUrl: text("logo_url"),
    galleryUrls: jsonb("gallery_urls").$type<string[]>().notNull().default([]),
    caseStudyEn: text("case_study_en"),
    caseStudyAr: text("case_study_ar"),
    isCaseStudyPublic: boolean("is_case_study_public").notNull().default(false),
    technicalNotes: text("technical_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("projects_slug_uidx").on(t.slug),
    index("projects_client_idx").on(t.clientId),
  ]
);

export const deployments = pgTable(
  "deployments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("vercel"),
    environment: text("environment", {
      enum: ["development", "preview", "staging", "production"],
    })
      .notNull()
      .default("production"),
    commitSha: text("commit_sha"),
    branch: text("branch").default("main"),
    deploymentUrl: text("deployment_url"),
    status: text("status", { enum: ["queued", "building", "ready", "failed", "cancelled"] })
      .notNull()
      .default("ready"),
    deployedAt: timestamp("deployed_at", { withTimezone: true }).defaultNow().notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("deployments_project_idx").on(t.projectId),
    index("deployments_client_idx").on(t.clientId),
  ]
);

export const domains = pgTable(
  "domains",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    domainName: text("domain_name").notNull(),
    registrar: text("registrar").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    autoRenew: boolean("auto_renew").notNull().default(true),
    sslStatus: text("ssl_status", {
      enum: ["active", "pending", "expiring_soon", "expired", "none"],
    })
      .notNull()
      .default("pending"),
    dnsNotes: text("dns_notes"),
    annualCostMinor: integer("annual_cost_minor").notNull().default(0),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("USD"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("domains_name_uidx").on(t.domainName),
    index("domains_client_idx").on(t.clientId),
    index("domains_expires_idx").on(t.expiresAt),
  ]
);

export const hostingResources = pgTable(
  "hosting_resources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    provider: text("provider").notNull(),
    planName: text("plan_name").notNull(),
    productionUrl: text("production_url"),
    vercelProjectId: text("vercel_project_id"),
    environment: text("environment").notNull().default("production"),
    resourceLimits: text("resource_limits"),
    renewalAt: timestamp("renewal_at", { withTimezone: true }),
    monthlyCostMinor: integer("monthly_cost_minor").notNull().default(0),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("USD"),
    status: text("status", { enum: ["active", "warning", "suspended", "decommissioned"] })
      .notNull()
      .default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("hosting_client_idx").on(t.clientId)]
);

export const databaseResources = pgTable(
  "database_resources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }), // null for central System Hub DB
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    provider: text("provider", { enum: ["neon", "postgres_dedicated", "aws_rds", "other"] })
      .notNull()
      .default("neon"),
    identifier: text("identifier").notNull(),
    neonProjectId: text("neon_project_id"),
    neonBranchId: text("neon_branch_id"),
    databaseName: text("database_name").notNull().default("neondb"),
    environment: text("environment").notNull().default("production"),
    status: text("status", { enum: ["healthy", "warning", "unreachable", "provisioning"] })
      .notNull()
      .default("provisioning"),
    secretRefId: uuid("secret_ref_id").references(() => secretReferences.id, {
      onDelete: "set null",
    }),
    monthlyCostMinor: integer("monthly_cost_minor").notNull().default(0),
    currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
      .notNull()
      .default("USD"),
    technicalNotes: text("technical_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("db_resources_client_idx").on(t.clientId)]
);

export const dbMonitoringConfigs = pgTable("db_monitoring_configs", {
  id: uuid("id").defaultRandom().primaryKey(),
  databaseResourceId: uuid("database_resource_id")
    .notNull()
    .references(() => databaseResources.id, { onDelete: "cascade" }),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }),
  storageQuotaBytes: bigint("storage_quota_bytes", { mode: "number" })
    .notNull()
    .default(536870912), // 512 MB default free quota reference
  computeHoursQuota: integer("compute_hours_quota").notNull().default(191),
  maxConnectionsQuota: integer("max_connections_quota").notNull().default(100),
  monthlyBudgetMinor: integer("monthly_budget_minor").notNull().default(0),
  currency: text("currency", { enum: ["EGP", "SAR", "AED", "USD"] })
    .notNull()
    .default("USD"),
  alertThreshold50: boolean("alert_threshold_50").notNull().default(true),
  alertThreshold70: boolean("alert_threshold_70").notNull().default(true),
  alertThreshold85: boolean("alert_threshold_85").notNull().default(true),
  alertThreshold95: boolean("alert_threshold_95").notNull().default(true),
  checkIntervalMinutes: integer("check_interval_minutes").notNull().default(60),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const dbMetricSnapshots = pgTable(
  "db_metric_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    databaseResourceId: uuid("database_resource_id")
      .notNull()
      .references(() => databaseResources.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }),
    source: text("source", { enum: ["neon_api", "pg_stat", "unavailable"] })
      .notNull()
      .default("unavailable"),
    availabilityStatus: text("availability_status", {
      enum: ["online", "degraded", "unreachable", "unconfigured"],
    })
      .notNull()
      .default("unconfigured"),
    storageUsedBytes: bigint("storage_used_bytes", { mode: "number" }),
    computeSecondsUsed: integer("compute_seconds_used"),
    activeConnections: integer("active_connections"),
    estimatedCostMinor: integer("estimated_cost_minor"),
    highestThresholdTriggered: integer("highest_threshold_triggered"),
    rawMetadata: jsonb("raw_metadata").$type<Record<string, unknown>>().default({}),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("db_snapshots_res_recorded_idx").on(t.databaseResourceId, t.recordedAt)]
);

export const backupJobs = pgTable(
  "backup_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    databaseResourceId: uuid("database_resource_id")
      .notNull()
      .references(() => databaseResources.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }),
    scheduleType: text("schedule_type", { enum: ["daily", "weekly", "manual"] })
      .notNull()
      .default("daily"),
    retentionDays: integer("retention_days").notNull().default(30),
    storageTarget: text("storage_target", { enum: ["external_s3", "r2", "local_encrypted"] })
      .notNull()
      .default("external_s3"),
    objectKey: text("object_key").notNull(),
    checksumSha256: text("checksum_sha256"),
    sizeBytes: bigint("size_bytes", { mode: "number" }).default(0),
    encrypted: boolean("encrypted").notNull().default(true),
    status: text("status", { enum: ["running", "verified", "failed", "restored"] })
      .notNull()
      .default("running"),
    verificationNotes: text("verification_notes"),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => [index("backup_jobs_db_idx").on(t.databaseResourceId, t.startedAt)]
);
