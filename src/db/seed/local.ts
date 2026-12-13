import fs from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { hashPassword, DEFAULT_BCRYPT_ROUNDS } from "@/server/auth/password";
import { migrateDatabase } from "../migrate";
import * as schema from "../schema";
import { DEMO_PASSWORD, DEMO_USERS } from "./demo-data";
import { DEMO_TEAM_USERS } from "./demo-team-data";
import { listDemoTeamRoles, seedDemoTeams, type DemoUserTeams } from "./demo-teams";
import { localDatabasePath, resolveLocalUrl } from "./local-url";
import { seedDatabase, summarizeUsers, type SeedSummary } from "./seed";

export interface LocalSeedOptions {
  databaseUrl: string | undefined;
  /** Delete the database file (and its -wal/-shm) before migrating. */
  reset: boolean;
  bcryptRounds?: number;
  /**
   * Also seed the demo teams (extra accounts, two teams, sessions) and clear the rate limit
   * counters so switching between demo users often never locks anybody out. Only the local
   * script asks for it: the e2e suite keeps exactly the base data.
   */
  demoTeams?: boolean;
}

export interface LocalSeedResult extends SeedSummary {
  databasePath: string;
  /** Roles of every demo account in the demo teams; undefined unless `demoTeams` was set. */
  demoTeamRoles?: DemoUserTeams[];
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
    const bcryptRounds = options.bcryptRounds ?? DEFAULT_BCRYPT_ROUNDS;
    const summary = await seedDatabase(db, { bcryptRounds });
    if (!options.demoTeams) return { ...summary, databasePath };

    await seedDemoTeams(db, await hashPassword(DEMO_PASSWORD, bcryptRounds));
    // Local database only (the URL was checked above): a clean slate for sign-in and invite counters.
    await db.delete(schema.rateLimits);
    return {
      // Counted after the team sessions were added: they are sessions of the demo users too.
      users: await summarizeUsers(db, [...DEMO_USERS, ...DEMO_TEAM_USERS]),
      databasePath,
      demoTeamRoles: await listDemoTeamRoles(db),
    };
  } finally {
    client.close();
  }
}
