import { createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { resolveDatabaseConfig } from "./config";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema>;

export function createDb(config: { url: string; authToken?: string }): Db {
  const client = createClient({ url: config.url, authToken: config.authToken });
  void client.execute("PRAGMA foreign_keys = ON");
  return drizzle(client, { schema });
}

let instance: Db | null = null;

/**
 * Single database client for the app. Created lazily so that importing this
 * module (for example during `next build`) never needs database credentials.
 */
export function getDb(): Db {
  if (!instance) instance = createDb(resolveDatabaseConfig(process.env));
  return instance;
}
