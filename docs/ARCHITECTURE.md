# System Architecture — el system hub

## 1. Experience Boundaries
- **Public Website (`src/app/(public)`)**: SEO-indexed marketing experience reading dynamic Services, Packages, Portfolio Case Studies, and FAQs from PostgreSQL; submits spam-protected consultations into `leads`.
- **Internal Admin Console (`src/app/admin`)**: Protected by `requireAdmin(permission)` + optional TOTP 2FA. Executes inside `withTenantContext({ bypassRls: true })` and writes `audit_logs` on mutations.
- **Isolated Client Portal (`src/app/portal`)**: Protected by `requireClientAccess()`, resolving `clientId` strictly from the authenticated server session. Executes inside `withTenantContext({ clientId })` which activates PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`) on 30+ tenant tables.

## 2. Multi-Tenancy Strategy
- **Central Platform Database (`neondb` on Neon PostgreSQL)**: Holds clients, projects, subscriptions, invoices, support tickets, technical resource registries, and synced merchant metrics isolated by `client_id` + PostgreSQL RLS policies (`src/db/rls.sql`).
- **Storefront Separation**: Custom merchant storefronts operate in isolated storefront databases tracked via `database_resources` and `secret_references` (AES-256-GCM encrypted), syncing operational data without co-mingling raw merchant credentials.

## 3. Background Processing & Reliability
- Durable `outbox_jobs` table (`src/lib/outbox.ts`) supports idempotency keys, exponential backoff retries, and dead-letter tracking for WhatsApp notifications, lead alerts, and scheduled monitoring checks.
- Scheduled `/api/cron/run` endpoint (triggered by Vercel Cron with `CRON_SECRET`) executes database telemetry collection, domain expiry checks, daily/weekly encrypted backups, and pending outbox retries.
