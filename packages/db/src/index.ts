import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

/** One pool per server process. The caller owns shutdown, including on test failure. */
export function createDatabase(connectionString: string) {
  const pool = new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
  });
  const db = drizzle(pool, { schema });
  return { db, pool, close: () => pool.end() };
}
export type Db = ReturnType<typeof createDatabase>["db"];
export type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];
