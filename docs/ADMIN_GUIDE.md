# Admin User Guide

1. **Sign In & Enable 2FA**: Sign in at `/login` with your Admin credentials, then immediately enable TOTP 2FA under account security.
2. **Manage Services & Dynamic Packages**: Use `/admin/services` and `/admin/packages` to configure offerings, limits (`-1` for unlimited), and custom quotations. Nothing is hardcoded.
3. **Sales Pipeline & Onboarding**: New public consultation submissions arrive in `/admin/leads` as `New`. Progress leads through stages and click **Convert** to instantiate a Client record.
4. **Client 360° Workspace**: Open `/admin/clients/[id]` to inspect all 13 tabs for any merchant (Overview, Projects, Services, Subscriptions, Payments, Invoices, Domains, Hosting, Databases, Usage, Integrations, Support, Activity).
5. **Financial Verification**: Manual, bank transfer, and cash payments enter as `Pending Verification`. Click **Verify Payment** in `/admin/finance` to transactionally credit the invoice and notify the client.
