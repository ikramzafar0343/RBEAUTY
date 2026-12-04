-- Least-privilege runtime role (audit: "app connects as the superuser used for migrations").
-- The API connects as `musafir_app` (DATABASE_URL); migrations run as the schema owner
-- (DATABASE_MIGRATE_URL). The role itself is created outside migrations (it needs a
-- password): deploy/docker/initdb/01-runtime-role.sh for new databases, deploy/DATABASE.md
-- for existing ones. When the role does not exist (local single-role setups) this is a no-op.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'musafir_app') THEN
    GRANT USAGE ON SCHEMA public TO musafir_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO musafir_app;
    GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO musafir_app;
    -- Tables/sequences created by later migrations (run by this same owner role).
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO musafir_app;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO musafir_app;
    -- The migration ledger is read-only for the application.
    REVOKE INSERT, UPDATE, DELETE ON schema_migration FROM musafir_app;
  END IF;
END
$$;
