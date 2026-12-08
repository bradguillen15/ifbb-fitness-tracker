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
 * Clears the sign-up and sign-in IP rate limit counters. The suite registers and signs in more
 * often than one IP may per window, and the limits themselves are covered by unit tests.
 */
export async function resetRegisterRateLimit() {
  const { createClient } = await import("@libsql/client");
  const client = createClient({ url: E2E_DB_URL });
  try {
    await client.execute("DELETE FROM rate_limits WHERE key LIKE 'register:ip:%' OR key LIKE 'signin:ip:%'");
  } finally {
    client.close();
  }
}
