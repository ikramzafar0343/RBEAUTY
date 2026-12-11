#!/bin/sh
# First-boot only (docker-entrypoint-initdb.d). Creates the least-privilege runtime role
# `musafir_app` with the password from POSTGRES_APP_PASSWORD (never a hard-coded value).
# Table grants come from Database/migrations/0021_runtime_role_grants.sql.
set -eu

if [ -z "${POSTGRES_APP_PASSWORD:-}" ] || [ "${POSTGRES_APP_PASSWORD}" = "CHANGE_ME" ]; then
  echo "init-roles: set POSTGRES_APP_PASSWORD to a strong value before the first boot" >&2
  exit 1
fi

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_password="$POSTGRES_APP_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE musafir_app LOGIN PASSWORD %L', :'app_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'musafir_app')
\gexec
GRANT CONNECT ON DATABASE musafir TO musafir_app;
SQL
