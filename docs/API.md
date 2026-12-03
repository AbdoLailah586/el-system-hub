# API Documentation — el system hub

All endpoints validate payloads with Zod and return `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.

## Public & Auth
- `GET /api/health` — Database connectivity health check.
- `POST /api/locale` — Switch UI locale (`en` | `ar`) cookie and persist user preference.
- `POST /api/auth/login` — Argon2id credential login + 2FA challenge support.
- `POST /api/auth/register` — Onboard new client workspace + portal owner account.
- `POST /api/auth/logout` — Revoke active session and clear cookie.
- `GET/POST /api/auth/2fa` — Generate TOTP secret, enable/disable 2FA, verify login challenge.
- `POST /api/public/leads` — Rate-limited, honeypot/Turnstile-protected consultation form submission.

## Internal Admin (`/api/admin/*`)
Protected by `requireAdmin(permission)` and CSRF same-origin assertion:
- `GET/POST /api/admin/clients`, `PATCH /api/admin/clients/[id]`
- `GET/POST /api/admin/leads` (pipeline stage transitions + lead-to-client conversion)
- `GET/POST/PATCH /api/admin/services`
- `GET/POST/PATCH /api/admin/packages`
- `GET/POST/PATCH /api/admin/subscriptions`
- `GET/POST /api/admin/finance` (invoices, manual/bank/cash payments, transactional verification, refunds)
- `GET/POST /api/admin/infrastructure` (projects, domains, hosting, databases with masked secrets, deployments)
- `GET/POST /api/admin/monitoring` (Neon API telemetry collector, 50/70/85/95% thresholds, encrypted backup & restore verify)
- `GET/POST /api/admin/operations` (products/variants, compatibility rules, order FSM, atomic stock adjustments, loyalty ledger)
- `GET/POST /api/admin/integrations` (WhatsApp Cloud, Meta, Google, GitHub, Vercel, payment adapters, notification rules, templates)
- `GET/POST /api/admin/support` (tickets, public replies, internal notes)
- `POST /api/admin/outbox/run` (manual outbox processing)

## Client Portal (`/api/portal/*`)
Protected by `requireClientAccess()` (strict session-derived `clientId` + PostgreSQL RLS):
- `GET/POST /api/portal/support` (never exposes `isInternalNote`)
- `POST /api/portal/upgrade-request`
- `PATCH /api/portal/settings`
- `GET/POST /api/portal/integrations`
- `GET /api/portal/operations`

## Webhooks & Cron
- `GET/POST /api/webhooks/whatsapp` — Meta challenge verification + `X-Hub-Signature-256` HMAC validation.
- `POST /api/webhooks/payments/[provider]` — Adapter endpoint (`paymob`, `kashier`, `fawry`, `stripe`).
- `POST /api/cron/run` — `Bearer CRON_SECRET` scheduled telemetry, daily/weekly backups, expiry alerts, and outbox processing.
