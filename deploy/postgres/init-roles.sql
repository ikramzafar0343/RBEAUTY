-- First-boot only (docker-entrypoint-initdb.d).
-- Superuser / schema owner is POSTGRES_USER (musafir). Runtime app role below.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'musafir_app') THEN
    CREATE ROLE musafir_app LOGIN PASSWORD 'CHANGE_ME';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE musafir TO musafir_app;
