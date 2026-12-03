# Integrations Setup Guide

All integrations report truthful verification states (`not_configured`, `awaiting_credentials`, `connected`, `error`). No integration is marked connected until live verification succeeds.

- **Meta WhatsApp Cloud API**: Supply `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, and `WHATSAPP_VERIFY_TOKEN`. Point Meta Webhooks to `https://<your-domain>/api/webhooks/whatsapp`. Configure event triggers (order confirmation, shipping, low stock) per client in `/admin/integrations`.
- **GitHub & Vercel**: Supply `GITHUB_TOKEN` / `VERCEL_TOKEN` and click **Verify** in `/admin/integrations` to verify real repository and project connectivity.
- **Meta Graph / Google Analytics / Search Console / Merchant Center**: Store client property identifiers and OAuth/API tokens encrypted in `secret_references`.
- **Payment Gateways (Paymob, Kashier, Fawry, Stripe)**: EGP is configured as the primary currency. Supply provider keys and webhook secrets in environment variables before enabling live payment webhooks (`/api/webhooks/payments/[provider]`).
