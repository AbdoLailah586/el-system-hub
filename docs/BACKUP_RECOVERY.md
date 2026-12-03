# Backup & Disaster Recovery Guide

## Independent Backup Architecture
- **Schedule**: `/api/cron/run` executes daily backups (30-day retention) and weekly Sunday backups (90-day retention).
- **Encryption**: Every backup payload is encrypted with AES-256-GCM (`BACKUP_ENCRYPTION_KEY`) and verified with a SHA-256 checksum prior to completion.
- **Off-Provider Isolation**: Configure `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, and S3/R2 keys so encrypted backups reside outside your Neon account.
- **Restore Verification**: From `/admin/monitoring`, click **Verify Backup & Restore** on any backup job to validate SHA-256 integrity and test decryption against the stored `BACKUP_ENCRYPTION_KEY`.
- **Database Monitoring Alerts**: Threshold rules alert admins at **50%**, **70%**, **85%**, and **95%** utilization across storage, compute, connections, and monthly budget.
