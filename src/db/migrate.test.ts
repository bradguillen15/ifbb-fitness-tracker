import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { seedCatalog } from "./seed/seed";
import { migrateDatabase } from "./migrate";
import * as schema from "./schema";

const MIGRATIONS = path.resolve(process.cwd(), "drizzle");

/** A copy of the migrations folder that stops at `lastTag`: the schema production had before it. */
function migrationsUpTo(target: string, lastTag: string) {
  fs.cpSync(MIGRATIONS, target, { recursive: true });
  const journalPath = path.join(target, "meta", "_journal.json");
  const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as { entries: { idx: number; tag: string }[] };
  const last = journal.entries.find((entry) => entry.tag === lastTag);
  if (!last) throw new Error(`Unknown migration ${lastTag}`);
  journal.entries = journal.entries.filter((entry) => entry.idx <= last.idx);
  fs.writeFileSync(journalPath, JSON.stringify(journal, null, 2));
}

async function rows(client: Client, sql: string) {
  return (await client.execute(sql)).rows.map((row) => ({ ...row }));
}

describe("migration 0008: teams and team sessions lose sex and category", () => {
  let dir: string;
  let client: Client;

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "ifbb-migrate-"));
    const oldFolder = path.join(dir, "drizzle-0007");
    migrationsUpTo(oldFolder, "0007_nasty_dazzler");

    client = createClient({ url: `file:${path.join(dir, "prod-like.db")}` });
    // The app opens its connection like this: foreign keys on.
    await client.execute("PRAGMA foreign_keys = ON");
    const db = drizzle(client, { schema });
    await migrateDatabase(db, oldFolder);
    await seedCatalog(db);

    // Data as production holds it: raw SQL, because the old columns are not in the current schema.
    await client.batch([
      "INSERT INTO users (id, name, email, role) VALUES ('u-lead', 'Lead', 'lead@x.test', 'competitor'), ('u-mem', 'Member', 'mem@x.test', 'competitor'), ('u-inv', 'Invited', 'inv@x.test', 'competitor')",
      "INSERT INTO teams (id, name, category_id, sex, created_at) VALUES ('t1', 'Alpha', 'oro', 'female', 1000), ('t2', 'Beta', NULL, 'mixed', 2000)",
      "INSERT INTO team_members (team_id, user_id, role, created_at) VALUES ('t1', 'u-lead', 'leader', 1100), ('t1', 'u-mem', 'member', 1200), ('t2', 'u-mem', 'leader', 2100)",
      "INSERT INTO team_invitations (team_id, user_id, invited_by, status, created_at) VALUES ('t1', 'u-inv', 'u-lead', 'pending', 1300), ('t2', 'u-lead', 'u-mem', 'declined', 2200)",
      "INSERT INTO team_sessions (id, team_id, date, category_id, name, created_at) VALUES ('ts1', 't1', '2026-11-01', 'plata', 'Circuito', 1400), ('ts2', 't1', '2026-11-08', 'oro', NULL, 1500), ('ts3', 't2', '2026-11-01', 'bronce', NULL, 2300)",
      "INSERT INTO sessions (id, user_id, category_id, date, type, total_reps, complete, notes, team_session_id) VALUES ('s1', 'u-lead', 'plata', '2026-11-01', 'training', 100, 1, '', 'ts1'), ('s2', 'u-mem', 'plata', '2026-11-01', 'competition', 90, 1, '', 'ts1'), ('s3', 'u-mem', 'oro', '2026-11-08', 'training', 80, 0, '', 'ts2'), ('s4', 'u-lead', 'bronce', '2026-11-02', 'training', 70, 1, '', NULL)",
    ]);

    await migrateDatabase(db);
  });

  afterAll(() => {
    client.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("keeps every team, member, invitation, team session and session link", async () => {
    expect(await rows(client, "SELECT id, name, created_at FROM teams ORDER BY id")).toEqual([
      { id: "t1", name: "Alpha", created_at: 1000 },
      { id: "t2", name: "Beta", created_at: 2000 },
    ]);
    expect(await rows(client, "SELECT team_id, user_id, role, created_at FROM team_members ORDER BY team_id, user_id")).toEqual([
      { team_id: "t1", user_id: "u-lead", role: "leader", created_at: 1100 },
      { team_id: "t1", user_id: "u-mem", role: "member", created_at: 1200 },
      { team_id: "t2", user_id: "u-mem", role: "leader", created_at: 2100 },
    ]);
    expect(await rows(client, "SELECT team_id, user_id, invited_by, status, created_at FROM team_invitations ORDER BY team_id")).toEqual([
      { team_id: "t1", user_id: "u-inv", invited_by: "u-lead", status: "pending", created_at: 1300 },
      { team_id: "t2", user_id: "u-lead", invited_by: "u-mem", status: "declined", created_at: 2200 },
    ]);
    expect(await rows(client, "SELECT id, team_id, date, name, created_at FROM team_sessions ORDER BY id")).toEqual([
      { id: "ts1", team_id: "t1", date: "2026-11-01", name: "Circuito", created_at: 1400 },
      { id: "ts2", team_id: "t1", date: "2026-11-08", name: null, created_at: 1500 },
      { id: "ts3", team_id: "t2", date: "2026-11-01", name: null, created_at: 2300 },
    ]);
    expect(await rows(client, "SELECT id, team_session_id FROM sessions ORDER BY id")).toEqual([
      { id: "s1", team_session_id: "ts1" },
      { id: "s2", team_session_id: "ts1" },
      { id: "s3", team_session_id: "ts2" },
      { id: "s4", team_session_id: null },
    ]);
  });

  it("leaves no dangling foreign key and drops the columns", async () => {
    expect(await rows(client, "PRAGMA foreign_key_check")).toEqual([]);
    const columns = async (table: string) => (await rows(client, `PRAGMA table_info(${table})`)).map((c) => c.name);
    expect(await columns("teams")).toEqual(["id", "name", "created_at", "country_code"]);
    expect(await columns("team_sessions")).toEqual(["id", "team_id", "date", "name", "created_at"]);
    const indexes = await rows(client, "PRAGMA index_list(team_sessions)");
    expect(indexes.map((i) => i.name)).toContain("team_sessions_team_date_idx");
  });

  it("keeps the foreign key actions working: team session delete nulls links, team delete cascades", async () => {
    await client.execute("PRAGMA foreign_keys = ON");
    await client.execute("DELETE FROM team_sessions WHERE id = 'ts3'");
    await client.execute("DELETE FROM team_sessions WHERE id = 'ts1'");
    expect(await rows(client, "SELECT id, team_session_id FROM sessions WHERE id IN ('s1', 's2', 's3') ORDER BY id")).toEqual([
      { id: "s1", team_session_id: null },
      { id: "s2", team_session_id: null },
      { id: "s3", team_session_id: "ts2" },
    ]);
    await client.execute("DELETE FROM teams WHERE id = 't1'");
    expect(await rows(client, "SELECT id FROM team_sessions")).toEqual([]);
    expect(await rows(client, "SELECT team_id FROM team_members WHERE team_id = 't1'")).toEqual([]);
    expect(await rows(client, "SELECT team_id FROM team_invitations WHERE team_id = 't1'")).toEqual([]);
    // The link of the team session that went with the team was cleared; the session itself stays.
    expect(await rows(client, "SELECT id, team_session_id FROM sessions WHERE id = 's3'")).toEqual([
      { id: "s3", team_session_id: null },
    ]);
  });
});

describe("migration 0009: existing users and teams become Costa Rica", () => {
  let dir: string;
  let client: Client;

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "ifbb-migrate-"));
    const oldFolder = path.join(dir, "drizzle-0008");
    migrationsUpTo(oldFolder, "0008_redundant_robin_chapel");

    client = createClient({ url: `file:${path.join(dir, "prod-like.db")}` });
    await client.execute("PRAGMA foreign_keys = ON");
    const db = drizzle(client, { schema });
    await migrateDatabase(db, oldFolder);
    await client.batch([
      "INSERT INTO users (id, name, email, role) VALUES ('u1', 'Ana', 'ana@x.test', 'competitor')",
      "INSERT INTO teams (id, name, created_at) VALUES ('t1', 'Alpha', 1000)",
    ]);
    await migrateDatabase(db);
  });

  afterAll(() => {
    client.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("keeps the rows and stamps them CR without touching their other columns", async () => {
    expect(await rows(client, "SELECT code, name FROM countries")).toEqual([{ code: "CR", name: "Costa Rica" }]);
    expect(await rows(client, "SELECT id, name, email, country_code FROM users")).toEqual([
      { id: "u1", name: "Ana", email: "ana@x.test", country_code: "CR" },
    ]);
    expect(await rows(client, "SELECT id, name, created_at, country_code FROM teams")).toEqual([
      { id: "t1", name: "Alpha", created_at: 1000, country_code: "CR" },
    ]);
    expect(await rows(client, "PRAGMA foreign_key_check")).toEqual([]);
  });
});
