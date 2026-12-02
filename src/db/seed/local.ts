import fs from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrateDatabase } from "../migrate";
import * as schema from "../schema";
import { localDatabasePath, resolveLocalUrl } from "./local-url";
import { seedDatabase, type SeedSummary } from "./seed";

export interface LocalSeedOptions {
  databaseUrl: string | undefined;
  /** Delete the database file (and its -wal/-shm) before migrating. */
  reset: boolean;
  bcryptRounds?: number;
}

export interface LocalSeedResult extends SeedSummary {
  databasePath: string;
}

export async function runLocalSeed(options: LocalSeedOptions): Promise<LocalSeedResult> {
  const url = resolveLocalUrl(options.databaseUrl);
  const databasePath = localDatabasePath(url);

  if (options.reset) {
    for (const suffix of ["", "-wal", "-shm"]) {
      fs.rmSync(`${databasePath}${suffix}`, { force: true });
    }
  }

  const client = createClient({ url });
  try {
    const db = drizzle(client, { schema });
    await migrateDatabase(db);
    const summary = await seedDatabase(db, { bcryptRounds: options.bcryptRounds });
    return { ...summary, databasePath };
  } finally {
    client.close();
  }
}
