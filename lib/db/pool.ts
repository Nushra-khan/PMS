import { Pool, PoolClient } from "pg";

import { env } from "@/lib/env";

let pool: Pool | null = null;
let lastConnectionErrorAt = 0;

export function getDbPool() {
  if (!env.databaseUrl) {
    return null;
  }

  if (!pool) {
    pool = new Pool({
      connectionString: env.databaseUrl,
      max: 4,
      // A cold Supabase pooler connection (TLS handshake, project waking up)
      // often takes more than a second, so allow 10s unless overridden.
      connectionTimeoutMillis: Number(process.env.DB_CONNECT_TIMEOUT_MS ?? 10_000),
      idleTimeoutMillis: 5000
    });
  }

  return pool;
}

export async function getDbClient() {
  const db = getDbPool();

  if (!db) {
    return null;
  }

  try {
    return (await db.connect()) satisfies PoolClient;
  } catch (error) {
    const now = Date.now();

    if (now - lastConnectionErrorAt > 10_000) {
      const message = error instanceof Error ? error.message : "Unknown database error";
      console.error(`[database] connection failed: ${message}`);
      lastConnectionErrorAt = now;
    }

    return null;
  }
}
