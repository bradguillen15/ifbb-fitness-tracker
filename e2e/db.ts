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
 * Clears the sign-up, sign-in IP and team invitation rate limit counters. The suite registers and signs in more
 * often than one IP may per window, and the limits themselves are covered by unit tests.
 */
export async function resetRegisterRateLimit() {
  const { createClient } = await import("@libsql/client");
  const client = createClient({ url: E2E_DB_URL });
  try {
    await client.execute("DELETE FROM rate_limits WHERE key LIKE 'register:ip:%' OR key LIKE 'signin:ip:%' OR key LIKE 'invite:leader:%'");
  } finally {
    client.close();
  }
}

/**
 * Links every session of the given users to a team session of the team (one per date and
 * category, created on demand), as if each member had linked their history through the UI.
 * The ranking only counts linked sessions, and linking through the UI is covered elsewhere.
 */
export async function linkHistoryToTeam(teamId: string, userIds: string[]) {
  const { createClient } = await import("@libsql/client");
  const { randomUUID } = await import("node:crypto");
  const client = createClient({ url: E2E_DB_URL });
  try {
    const marks = userIds.map(() => "?").join(", ");
    const found = await client.execute({
      sql: `SELECT DISTINCT date, category_id FROM sessions WHERE user_id IN (${marks})`,
      args: userIds,
    });
    for (const row of found.rows) {
      const id = randomUUID();
      await client.execute({
        sql: "INSERT INTO team_sessions (id, team_id, date, category_id) VALUES (?, ?, ?, ?)",
        args: [id, teamId, String(row.date), String(row.category_id)],
      });
      await client.execute({
        sql: `UPDATE sessions SET team_session_id = ? WHERE date = ? AND category_id = ? AND user_id IN (${marks})`,
        args: [id, String(row.date), String(row.category_id), ...userIds],
      });
    }
  } finally {
    client.close();
  }
}
