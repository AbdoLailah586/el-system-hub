# Deployment Guide (GitHub + Vercel + Neon PostgreSQL)

## 1. Rotate Any Exposed Credentials First
Before deploying to production, rotate your Neon database password and Neon Personal API Key (`napi_...`) inside the Neon Console.

## 2. Database Provisioning & Migrations
1. Create or verify your `production` and `preview` branches in Neon (`aws-eu-central-1`).
2. Configure `DATABASE_URL` and `DATABASE_DIRECT_URL` locally or in CI.
3. Apply migrations and PostgreSQL RLS policies:
   ```bash
   npm run db:migrate
   ```
4. Bootstrap roles, permissions, 8 service categories, and initial Admin user:
   ```bash
   npm run db:seed:system
   ```

## 3. Vercel Deployment
1. Import `AbdoLailah586/el-system-hub` in Vercel.
2. Framework Preset: **Next.js**.
3. Configure all Production Environment Variables listed in [ENV_GUIDE.md](ENV_GUIDE.md).
4. Ensure `vercel.json` Cron (`/api/cron/run`) is active and `CRON_SECRET` is configured.
5. Deploy and verify `GET /api/health` returns `{ "status": "healthy", "database": "connected" }`.
