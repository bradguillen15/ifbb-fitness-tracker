import fs from "node:fs";
import path from "node:path";

/** Throwaway database used only by the e2e run. Never a Turso URL. */
export const E2E_DB_URL = "file:./temp-e2e.db";
export const E2E_DB_PATH = path.resolve(process.cwd(), "temp-e2e.db");
export const E2E_BCRYPT_ROUNDS = 4;

export function removeE2eDatabase() {
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    fs.rmSync(`${E2E_DB_PATH}${suffix}`, { force: true });
  }
}

/**
 * Clears the sign-up rate limit counters. The suite registers more accounts than one IP
 * may create per window, and the limit itself is covered by unit tests.
 */
export async function resetRegisterRateLimit() {
  const { createClient } = await import("@libsql/client");
  const client = createClient({ url: E2E_DB_URL });
  try {
    await client.execute("DELETE FROM rate_limits WHERE key LIKE 'register:ip:%'");
  } finally {
    client.close();
  }
}
