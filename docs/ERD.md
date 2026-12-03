# Database ERD — el system hub

The relational schema lives in `src/db/schema/` (54 tables, generated in `drizzle/0000_init_el_system_hub.sql`) with PostgreSQL Row-Level Security enforced in `src/db/rls.sql`.

```mermaid
erDiagram
    users ||--o{ sessions : "has"
    users ||--o{ user_roles : "assigned"
    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "defines"

    clients ||--o{ client_users : "members"
    clients ||--o{ projects : "owns"
    clients ||--o{ subscriptions : "subscribes"
    clients ||--o{ invoices : "billed"
    clients ||--o{ domains : "registers"
    clients ||--o{ hosting_resources : "hosts"
    clients ||--o{ database_resources : "provisions"
    clients ||--o{ integrations : "connects"
    clients ||--o{ support_tickets : "opens"

    packages ||--o{ package_services : "includes"
    services ||--o{ package_services : "bundled"
    packages ||--o{ package_limits : "enforces"
    subscriptions ||--o{ subscription_items : "addons"
    invoices ||--o{ payments : "settled"
    payments ||--o{ refunds : "refunded"

    database_resources ||--o{ db_monitoring_configs : "thresholds"
    database_resources ||--o{ db_metric_snapshots : "telemetry"
    database_resources ||--o{ backup_jobs : "backups"

    clients ||--o{ store_products : "catalog"
    store_products ||--o{ product_variants : "skus"
    store_products ||--o{ product_compatibilities : "compatibility"
    clients ||--o{ store_customers : "crm"
    store_customers ||--o{ store_orders : "orders"
    store_orders ||--o{ order_status_history : "audit"
    product_variants ||--o{ stock_movements : "ledger"
    store_customers ||--o{ loyalty_accounts : "loyalty"
    loyalty_accounts ||--o{ loyalty_transactions : "txs"
```
