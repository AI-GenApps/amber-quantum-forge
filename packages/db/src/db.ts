import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { instrumentPostgresClient } from "./query-timing";
import * as schema from "./schema";

let _db: ReturnType<typeof drizzle> | null = null;

function positiveIntFromEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

/**
 * Pool settings for a serverless (Vercel Fluid) instance talking to Neon.
 * postgres.js defaults never close an idle connection (`idle_timeout: 0`)
 * and wait up to 30 s to connect. A suspended function instance keeps such a
 * socket after Neon (or a NAT) has dropped it, so the first query after a
 * pause could stall on a dead connection; recycling idle connections and
 * capping connection age bounds that. Overridable per deploy without code.
 */
export function postgresPoolOptions(): postgres.Options<Record<string, never>> {
  return {
    max: positiveIntFromEnv("DATABASE_POOL_MAX", 10),
    idle_timeout: positiveIntFromEnv("DATABASE_IDLE_TIMEOUT_SECONDS", 20),
    max_lifetime: positiveIntFromEnv("DATABASE_MAX_LIFETIME_SECONDS", 300),
    connect_timeout: positiveIntFromEnv("DATABASE_CONNECT_TIMEOUT_SECONDS", 10),
  };
}

export const db = new Proxy({} as ReturnType<typeof drizzle>, {
  get(_target, prop, receiver) {
    if (!_db) {
      if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL environment variable is not set");
      }
      const queryClient = instrumentPostgresClient(
        postgres(process.env.DATABASE_URL, postgresPoolOptions()),
        { prepare: process.env.DATABASE_PREPARE === "true" },
      );
      _db = drizzle({ client: queryClient, schema });
    }
    return Reflect.get(_db, prop, receiver);
  },
});
