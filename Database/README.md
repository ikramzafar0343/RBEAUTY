# Database (PostgreSQL 16)

Schema changes for the RBEAUTY store, as ordered, forward-only SQL migrations.

```
Database/
└── migrations/
    ├── 0001_init.sql
    ├── …
    └── 0021_runtime_role_grants.sql
```

## Rules

- **Forward-only and immutable.** Never edit or rename a migration that has been applied
  anywhere: the runner stores a checksum per file and refuses to start on drift. Fix mistakes
  with a new, higher-numbered migration. (That is why historical filenames such as
  `0002_zermae_…` and `0006_equestrian_…` keep their names — they are ledger history, not live brand.)
- **One concern per file**, named `NNNN_short_description.sql`, numbered without gaps.
- **Expand → migrate → contract** for anything a running app depends on: add new columns or
  tables first, backfill, switch the code, and only drop the old shape in a later release.
- **Large-table indexes** go in their own file starting with `-- migrate:no-transaction` and a
  single `Create INDEX CONCURRENTLY` statement.
- **Constraints on existing data** are added `NOT VALID` and validated in a follow-up migration
  (see `0016` / `0017`).
- **No secrets.** Role passwords are set outside migrations (see `deploy/DATABASE.md`).

## Running migrations

The runner lives in the Backend (`Backend/src/server/database/migration-runner.ts`). It takes
an advisory lock, applies pending files in order inside transactions, and records each file's
checksum in `schema_migration`.

| Where | Command |
| --- | --- |
| Local development | `npm run db:migrate` (repo root) or `npm run migrate:dev --prefix Backend` |
| Production / Compose | the one-shot `migrate` service (`npm run migrate` on the built image) |
| CI / pre-deploy check | `npm run migrate:check --prefix Backend` (exit 1 if anything is pending or drifted) |

Production never migrates on API boot. Migrations run as the schema owner
(`DATABASE_MIGRATE_URL`); the API and worker connect as the least-privilege app role
(`DATABASE_URL`, grants in `0021`).

## Seed data

- First admin account: `npm run db:seed` (insert-only; refuses weak credentials in production).
- Barber demo catalogue for local development: `npm run db:seed:catalog`.

Roles, pool sizing, backups and restore drills: `deploy/DATABASE.md` and `deploy/BACKUP.md`.
