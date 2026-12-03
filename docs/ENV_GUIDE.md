# Environment Variables Guide

Copy `.env.example` to `.env.local` for local work, and configure values inside Vercel Project Settings -> Environment Variables for Production/Preview.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Neon PostgreSQL pooled connection string (`?sslmode=require`) |
| `DATABASE_DIRECT_URL` | Recommended | Neon non-pooled connection string for `drizzle-kit` migrations |
| `AUTH_SECRET` | Yes | 64-char hex secret signing HTTP-only session tokens |
| `APP_ENCRYPTION_KEY` | Yes | 64-char hex AES-256-GCM key encrypting `secret_references` |
| `BACKUP_ENCRYPTION_KEY` | Yes | 64-char hex key encrypting off-provider backup snapshots |
| `CRON_SECRET` | Yes | Bearer token securing `/api/cron/run` |
| `BOOTSTRAP_ADMIN_EMAIL` / `PASSWORD` | Setup Only | Used by `npm run db:seed:system` to create initial Super Admin |
| `NEON_API_KEY`, `NEON_PROJECT_ID` | Optional | Enables live Neon compute/storage telemetry in `/admin/monitoring` |
| `BACKUP_S3_*` | Optional | External S3/Cloudflare R2 credentials independent from Neon |
| `WHATSAPP_*` | Optional (M7) | Official Meta WhatsApp Cloud API phone ID, token, app secret, verify token |
| `GITHUB_TOKEN`, `VERCEL_TOKEN` | Optional (M7) | Enables live repository & Vercel deployment status verification |
| `PAYMOB_*`, `KASHIER_*`, `FAWRY_*`, `STRIPE_*` | Optional (M7) | Activates live payment gateway adapters |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Optional | Enables Cloudflare Turnstile verification on public consultation forms |
