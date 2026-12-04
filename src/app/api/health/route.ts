import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { jsonOk } from "@/lib/http";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonOk({
      status: "degraded",
      database: "not_configured",
      timestamp: new Date().toISOString(),
    });
  }
  try {
    const start = Date.now();
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return jsonOk({
      status: "healthy",
      database: "connected",
      dbLatencyMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return jsonOk(
      {
        status: "unhealthy",
        database: "error",
        message: err instanceof Error ? err.message : "Database ping failed",
        timestamp: new Date().toISOString(),
      },
      503
    );
  }
}
