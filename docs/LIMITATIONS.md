# Known Issues & External Configuration Requirements

1. **Rotated Credentials Required Before Production Launch**:
   - Credentials previously shared during initial discovery were intentionally **not** reused or stored in the repository. Supply rotated `DATABASE_URL`, `DATABASE_DIRECT_URL`, `NEON_API_KEY`, `AUTH_SECRET`, `APP_ENCRYPTION_KEY`, `BACKUP_ENCRYPTION_KEY`, and `CRON_SECRET` via `.env.local` and Vercel Environment Variables, then run `npm run db:migrate && npm run db:seed:system`.
2. **External Integrations Awaiting Credentials (Honest Status)**:
   - **Meta WhatsApp Business Cloud API**: Webhook endpoint, signature verification, template rules, consent checks, and message dispatch are implemented and report `awaiting_credentials` until `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, and `WHATSAPP_VERIFY_TOKEN` are provided.
   - **Payment Gateways (`Paymob`, `Kashier`, `Fawry`, `Stripe`)**: Adapters and webhook endpoints are implemented with `EGP` as primary currency and return `503 PAYMENT_PROVIDER_AWAITING_CREDENTIALS` until merchant keys and HMAC secrets are configured.
   - **Neon Live Telemetry & Off-Host Backup Bucket**: Telemetry truthfully records `unconfigured` when `NEON_API_KEY` is absent; backups fall back to encrypted local storage (`./backups/`) until `BACKUP_S3_ENDPOINT` / bucket credentials are set.
   - **Spam Turnstile & Transactional Email**: Turnstile verification and Resend email dispatch activate automatically once `TURNSTILE_SECRET_KEY` and `RESEND_API_KEY` are supplied.
3. **E2E Browser Execution**:
   - `tests/e2e/platform.spec.ts` requires Chromium installed (`npx playwright install chromium`) and a running server (`npm run dev` or `npm run start`) with a live database connection.
