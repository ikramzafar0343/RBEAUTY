# Database (production)

PostgreSQL 16 for RBEAUTY. Schema is forward-only SQL under `Database/migrations/`.

## Roles

| Role | Env var | Purpose |
| --- | --- | --- |
| `musafir` | `DATABASE_MIGRATE_URL` | Schema owner. Migrations / one-shot `migrate` only. |
| `musafir_app` | `DATABASE_URL` | Least-privilege DML for API + worker. Grants in `0021_runtime_role_grants.sql`. |

Never point the running API at the owner URL in production.

## Pool math

`PG_POOL_MAX × (API instances) + worker + migrate(1) + admin reserve` must stay below Postgres `max_connections`.

Example single VPS: `PG_POOL_MAX=10` API + `5` worker ≈ 15 + a few admin slots.

## Compose / Docker

```bash
docker compose -f deploy/docker-compose.yml up -d postgres
docker compose -f deploy/docker-compose.yml run --rm migrate
```

First volume boot runs `deploy/postgres/init-roles.sh`, which creates `musafir_app` with `POSTGRES_APP_PASSWORD` (it refuses an empty or `CHANGE_ME` value). Existing volumes: `ALTER ROLE musafir_app PASSWORD ...`. Note: migration 0021 mentions an older script path; migrations are checksummed, so that comment is left unchanged.

## Migrate

| Where | Command |
| --- | --- |
| Local | `npm run db:migrate` |
| Image | `npm run migrate` / compose `migrate` service |
| Check | `npm run migrate:check --prefix Backend` |

`MIGRATE_ON_BOOT=false` in production. Roll forward only; recover bad deploys from backup (see `BACKUP.md`).

## TLS to Postgres

Set `PG_SSL=require` and optionally `PG_SSL_CA_FILE` for managed Postgres. Local Compose uses `PG_SSL=disable`.
