import { runLocalSeed } from "../src/db/seed/local";
import { E2E_BCRYPT_ROUNDS, E2E_DB_URL } from "./db";

/** Fresh migrated and seeded file database (fast hashes) before the app takes its first request. */
export default async function globalSetup() {
  await runLocalSeed({ databaseUrl: E2E_DB_URL, reset: true, bcryptRounds: E2E_BCRYPT_ROUNDS });
}
