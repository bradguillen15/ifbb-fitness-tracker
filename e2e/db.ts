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
