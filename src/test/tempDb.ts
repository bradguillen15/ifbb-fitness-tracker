import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import type { Db } from "@/db/client";
import { migrateDatabase } from "@/db/migrate";
import * as schema from "@/db/schema";

export interface TempDb {
  db: Db;
  path: string;
  cleanup: () => void;
}

/** A migrated, empty SQLite file in the OS temp dir, for tests that need a real database. */
export async function createTempDb(): Promise<TempDb> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ifbb-test-"));
  const file = path.join(dir, "test.db");
  const client = createClient({ url: `file:${file}` });
  await client.execute("PRAGMA foreign_keys = ON");
  const db = drizzle(client, { schema });
  await migrateDatabase(db);
  return {
    db,
    path: file,
    cleanup: () => {
      client.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
