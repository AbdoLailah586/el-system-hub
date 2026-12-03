# el system hub

> **Sell More. Handle Less.**  
> **زود مبيعاتك، وقلل مجهودك التشغيلي.**

Unified digital business operating system combining custom-engineered bilingual e-commerce storefronts, official Meta WhatsApp Cloud API automation, customer intelligence & compatibility-aware CRM, inventory control, financial & subscription governance, infrastructure & Neon database monitoring, and encrypted independent backups.

## Architecture Overview

- **Framework**: Next.js 15 (App Router) + TypeScript
- **Styling**: Strictly Light Theme (`#FFFFFF` / `#F7F9FA` surfaces, `#177B63` / `#8DD8C0` emerald accents) with Tailwind CSS, Radix UI primitives, Liquid Glass navigation, and cursor-responsive surfaces
- **Localization**: Full Arabic (`RTL`) & English (`LTR`) parity via `next-intl` (`Inter` + `IBM Plex Sans Arabic` + `Source Code Pro`)
- **Database**: Neon PostgreSQL + Drizzle ORM + PostgreSQL Row-Level Security (`src/db/rls.sql`)
- **Security**: Argon2id password hashing, HMAC-signed HTTP-only database sessions, RFC 6238 TOTP 2FA, AES-256-GCM encrypted secret references, RBAC, and tenant isolation

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Populate rotated Neon PostgreSQL credentials (`DATABASE_URL`, `DATABASE_DIRECT_URL`), `AUTH_SECRET`, `APP_ENCRYPTION_KEY`, `BACKUP_ENCRYPTION_KEY`, and `CRON_SECRET`.
3. Run migrations & PostgreSQL RLS setup:
   ```bash
   npm run db:migrate
   ```
4. Bootstrap RBAC roles, permissions, 8 service categories, and optional initial Admin (`BOOTSTRAP_ADMIN_*`):
   ```bash
   npm run db:seed:system
   ```
5. Start development server:
   ```bash
   npm run dev
   ```

## Verification Commands

- `npm run typecheck` — TypeScript strict validation
- `npm run i18n:check` — Verifies 100% Arabic/English translation key parity
- `npm run lint` — ESLint checks
- `npm run test` — Unit tests + Real PostgreSQL (`PGlite`) integration tests (RLS, Finance, Operations, Backups, Outbox)
- `npm run build` — Production Next.js build
- `npm run test:e2e` — Playwright end-to-end RTL/LTR and auth guard verification

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Database ERD](docs/ERD.md)
- [API Reference](docs/API.md)
- [Environment Variables Guide](docs/ENV_GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Admin User Guide](docs/ADMIN_GUIDE.md)
- [Backup & Disaster Recovery](docs/BACKUP_RECOVERY.md)
- [Integrations Setup Guide](docs/INTEGRATIONS_GUIDE.md)
