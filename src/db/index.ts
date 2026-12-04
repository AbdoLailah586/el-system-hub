import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import * as schema from "./schema";

export type AppDatabase = NodePgDatabase<typeof schema>;

declare global {
  var __elSystemHubPool: Pool | undefined;
  var __elSystemHubDbOverride: AppDatabase | undefined;
}

export function setTestDatabaseOverride(testDb: AppDatabase | undefined): void {
  globalThis.__elSystemHubDbOverride = testDb;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(globalThis.__elSystemHubDbOverride || process.env.DATABASE_URL);
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env.local and supply valid rotated Neon PostgreSQL credentials."
    );
  }
  return new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
    ssl: connectionString.includes("localhost") ? undefined : { rejectUnauthorized: true },
  });
}

export function getDb(): AppDatabase {
  if (globalThis.__elSystemHubDbOverride) {
    return globalThis.__elSystemHubDbOverride;
  }
  if (!globalThis.__elSystemHubPool) {
    globalThis.__elSystemHubPool = createPool();
  }
  return drizzle(globalThis.__elSystemHubPool, { schema });
}

export interface TenantContextOptions {
  clientId?: string | null;
  bypassRls?: boolean;
  enforceRuntimeRole?: boolean;
}

/**
 * Executes a database unit of work inside an explicit transaction with
 * PostgreSQL session variables (`app.current_client_id`, `app.bypass_rls`)
 * scoped via SET LOCAL so Row-Level Security isolates tenant queries.
 */
export async function withTenantContext<T>(
  options: TenantContextOptions,
  fn: (tx: AppDatabase) => Promise<T>
): Promise<T> {
  const database = getDb();
  return database.transaction(async (tx) => {
    const bypass = options.bypassRls ? "on" : "off";
    const clientIdVal = options.clientId ?? "";

    if (options.enforceRuntimeRole) {
      await tx.execute(sql.raw("SET LOCAL ROLE el_app_runtime"));
    }
    await tx.execute(
      sql`SELECT set_config('app.bypass_rls', ${bypass}, true), set_config('app.current_client_id', ${clientIdVal}, true)`
    );

    return fn(tx as unknown as AppDatabase);
  });
}

export { schema };
