#!/usr/bin/env bash
# Daily Postgres backup for RBEAUTY (Hostinger VPS).
# Requires: pg_dump, gzip. Set DATABASE_MIGRATE_URL or PG* env.
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/rbeauty}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"

if [[ -z "${DATABASE_MIGRATE_URL:-}" && -z "${PGDATABASE:-}" ]]; then
  echo "Set DATABASE_MIGRATE_URL (or standard PG* vars)" >&2
  exit 1
fi

OUT="$BACKUP_DIR/rbeauty-$STAMP.dump.gz"
echo "Writing $OUT"

if [[ -n "${DATABASE_MIGRATE_URL:-}" ]]; then
  pg_dump --no-owner --format=custom "$DATABASE_MIGRATE_URL" | gzip -c > "$OUT"
else
  pg_dump --no-owner --format=custom | gzip -c > "$OUT"
fi

find "$BACKUP_DIR" -type f -name 'rbeauty-*.dump.gz' -mtime "+$KEEP_DAYS" -delete
echo "Done. Retention ${KEEP_DAYS}d."
