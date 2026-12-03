-- PostgreSQL Row-Level Security (RLS) defense-in-depth for multi-tenant isolation.
-- Every request executes inside `withTenantContext({ clientId, bypassRls })`,
-- setting `app.current_client_id` and `app.bypass_rls` via SET LOCAL inside a transaction.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'el_app_runtime') THEN
    CREATE ROLE el_app_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
  GRANT USAGE ON SCHEMA public TO el_app_runtime;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO el_app_runtime;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO el_app_runtime;
EXCEPTION
  WHEN insufficient_privilege OR duplicate_object THEN
    NULL;
END $$;

-- Strict client_id-scoped tables
DO $$
DECLARE
  tbl text;
  tenant_tables text[] := ARRAY[
    'client_users',
    'support_tickets',
    'ticket_messages',
    'subscriptions',
    'subscription_items',
    'usage_limits',
    'usage_records',
    'invoices',
    'payments',
    'refunds',
    'projects',
    'deployments',
    'domains',
    'hosting_resources',
    'store_categories',
    'store_products',
    'product_variants',
    'product_compatibilities',
    'store_customers',
    'store_orders',
    'store_order_items',
    'order_status_history',
    'stock_movements',
    'loyalty_accounts',
    'loyalty_transactions',
    'integrations',
    'whatsapp_templates',
    'notification_rules',
    'message_logs',
    'marketing_events'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (
        current_setting(''app.bypass_rls'', true) = ''on''
        OR client_id::text = current_setting(''app.current_client_id'', true)
      ) WITH CHECK (
        current_setting(''app.bypass_rls'', true) = ''on''
        OR client_id::text = current_setting(''app.current_client_id'', true)
      );',
      tbl
    );
  END LOOP;
END $$;

-- Clients table uses id instead of client_id
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS clients_isolation_policy ON clients;
CREATE POLICY clients_isolation_policy ON clients
  USING (
    current_setting('app.bypass_rls', true) = 'on'
    OR id::text = current_setting('app.current_client_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'on'
  );

-- Secret references are strictly Admin/System only — never readable from a tenant context
ALTER TABLE secret_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE secret_references FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS secret_refs_admin_only_policy ON secret_references;
CREATE POLICY secret_refs_admin_only_policy ON secret_references
  USING (current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK (current_setting('app.bypass_rls', true) = 'on');

-- Nullable client_id infra/monitoring tables (NULL = platform internal only)
DO $$
DECLARE
  tbl text;
  nullable_tenant_tables text[] := ARRAY[
    'database_resources',
    'db_monitoring_configs',
    'db_metric_snapshots',
    'backup_jobs',
    'notifications'
  ];
BEGIN
  FOREACH tbl IN ARRAY nullable_tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS nullable_tenant_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY nullable_tenant_policy ON %I USING (
        current_setting(''app.bypass_rls'', true) = ''on''
        OR (client_id IS NOT NULL AND client_id::text = current_setting(''app.current_client_id'', true))
      ) WITH CHECK (
        current_setting(''app.bypass_rls'', true) = ''on''
      );',
      tbl
    );
  END LOOP;
END $$;
