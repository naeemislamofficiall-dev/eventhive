import { Pool } from "pg";
import { env } from "./env.js";
import { SCHEMA_SQL } from "./schema.js";

const needsSsl = /sslmode=require|neon\.tech|supabase\.co|aivencloud\.com/.test(env.DATABASE_URL);

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  max: 10,
});

let schemaReady: Promise<void> | null = null;

/** Creates tables/constraints if missing. Runs once per process (safe for serverless cold starts). */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = pool.query(SCHEMA_SQL).then(() => undefined);
    schemaReady.catch(() => {
      schemaReady = null; // retry on next request if it failed
    });
  }
  return schemaReady;
}
