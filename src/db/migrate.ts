import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import type { Db } from "./client";

/** Applies the SQL migrations in `drizzle/` (resolved from the project root). */
export async function migrateDatabase(db: Db, folder?: string): Promise<void> {
  await migrate(db, {
    migrationsFolder: folder ?? path.resolve(process.cwd(), "drizzle"),
  });
}
