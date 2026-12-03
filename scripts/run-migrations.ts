import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

async function main() {
  const url = process.env.DATABASE_DIRECT_URL || process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL or DATABASE_DIRECT_URL is required to run migrations.");
  }

  const pool = new Pool({
    connectionString: url,
    ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: true },
  });

  try {
    const db = drizzle(pool);
    console.log("Applying Drizzle SQL migrations...");
    await migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });

    const rlsPath = path.resolve(process.cwd(), "src/db/rls.sql");
    if (fs.existsSync(rlsPath)) {
      console.log("Applying PostgreSQL Row-Level Security (RLS) policies...");
      const rlsSql = fs.readFileSync(rlsPath, "utf8");
      await pool.query(rlsSql);
    }

    console.log("Migrations and RLS setup completed successfully.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
