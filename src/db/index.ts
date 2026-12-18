import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

declare global {
  var __gametransDb: Db | undefined;
}

/**
 * Shared connection through Supabase's transaction pooler (Supavisor, port 6543).
 * `prepare: false` is required in transaction mode; a small pool fits serverless.
 */
export function db(): Db {
  if (!globalThis.__gametransDb) {
    const client = postgres(env().DATABASE_URL, {
      prepare: false,
      max: 3,
      idle_timeout: 20,
      connect_timeout: 10,
      // Supavisor (transaction mode) can lose the answer to a query pipelined
      // behind another one on the same connection, which leaves the page waiting
      // forever. One query in flight per connection avoids it.
      max_pipeline: 1,
    });
    globalThis.__gametransDb = drizzle(client, { schema, casing: "snake_case" });
  }
  return globalThis.__gametransDb;
}

export { schema };
