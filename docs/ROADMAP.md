# Development Roadmap & Verification Status — el system hub

| Milestone | Scope | Implementation Status |
|---|---|---|
| **M1 — Foundation & Security** | Next.js App Router, Drizzle ORM, Neon schema (54 tables), PostgreSQL RLS (`el_app_runtime`), Argon2id auth, HTTP-only signed sessions, TOTP 2FA, RBAC, AES-256-GCM secret vault, EN/AR RTL/LTR i18n, CI checks | Implemented & Verified |
| **M2 — Public Marketing Website** | Homepage, Services, Solutions, Dynamic Packages, Portfolio & Case Studies, About, Contact/Consultation with spam protection & lead capture, FAQ, Auth pages, SEO sitemap/robots/JSON-LD | Implemented & Verified |
| **M3 — Internal Admin Dashboard** | Overview KPIs (real DB queries + empty states), Client 360° (13 tabs), Leads Pipeline + Conversion, Dynamic Service & Package Builders, Subscriptions, Finance/Invoices/Manual Payment Verification, Infrastructure, Support, Audit/Outbox | Implemented & Verified |
| **M4 — Isolated Client Portal** | Tenant-scoped Overview, My Website/Domains/SSL, My Services + Upgrade Requests, Subscription & Limits, Operations Reports, Integrations, Payments/Invoices, Support Tickets (no internal notes), Account/2FA Settings | Implemented & Verified |
| **M5 — Infra Monitoring & DR** | Neon telemetry collector (`50/70/85/95%` alerts), encrypted daily/weekly backups (`AES-256-GCM` + `SHA-256`), external S3/R2 target adapter, restore integrity verification | Implemented & Verified |
| **M6 — Merchant Business Operations** | Products/Variants/SKUs, Compatibility Rules Engine (e.g., iPhone 17 Pro Max -> USB-C), Order FSM + history, Atomic Stock Movements + Low-Stock Alerts, Customer CRM, Auditable Loyalty Ledger | Implemented & Verified |
| **M7 — External Integrations** | Meta WhatsApp Cloud API adapter + webhook HMAC/challenge + consent rules + retry outbox, Meta/Google/GitHub/Vercel verifiers, EGP Payment Gateway adapters (Paymob, Kashier, Fawry, Stripe) | Implemented; awaiting live external credentials |
| **M8 — Final QA & Documentation** | Unit tests, Real PostgreSQL (`PGlite`) RLS & transactional integration tests, Playwright E2E spec, TypeScript/ESLint/i18n checks, production Next.js build, full documentation suite | Implemented & Verified |
