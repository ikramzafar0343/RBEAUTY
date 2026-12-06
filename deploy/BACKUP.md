# Backups & disaster recovery

## What to back up

1. **Postgres** — full logical dump (schema + data).
2. **Uploads** — `Frontend/public/uploads` (or the Compose `uploads_data` volume).
3. **Secrets** — store `.env` offline (password manager / Hostinger vault), never in git.

## Daily dump (VPS cron)

Script: [`scripts/backup-postgres.sh`](scripts/backup-postgres.sh)

```cron
15 2 * * * /opt/rbeauty/deploy/scripts/backup-postgres.sh >> /var/log/rbeauty-backup.log 2>&1
```

Keeps 14 days of gzipped dumps under `/var/backups/rbeauty/` by default.

## Manual dump

```bash
pg_dump --no-owner --format=custom -f "rbeauty-$(date -u +%Y%m%dT%H%M%SZ).dump" "$DATABASE_MIGRATE_URL"
```

## Restore drill (quarterly)

1. Provision empty Postgres.
2. `pg_restore --clean --if-exists -d "$DATABASE_MIGRATE_URL" path/to/dump`.
3. Restore uploads volume / rsync uploads directory.
4. Run `npm run migrate:check --prefix Backend` (should be clean).
5. Hit `/health/ready` and spot-check admin + checkout.

## Rollback policy

Migrations are **forward-only**. Application rollback = redeploy previous git SHA + restore DB dump taken before the bad migrate. Do not edit applied migration files.
