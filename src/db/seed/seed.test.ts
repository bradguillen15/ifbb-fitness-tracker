import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { catalog } from "@/data/catalog";
import { verifyPassword } from "@/server/auth/password";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { categories, exercises, sessions, stationResults, users } from "../schema";
import { DEMO_PASSWORD, splitReps } from "./demo-data";
import { resolveLocalUrl } from "./local-url";
import { seedDatabase } from "./seed";

describe("resolveLocalUrl (seed guard)", () => {
  it("defaults to the local demo file", () => {
    expect(resolveLocalUrl(undefined)).toBe("file:./ifbb-local.db");
    expect(resolveLocalUrl("  ")).toBe("file:./ifbb-local.db");
  });

  it("accepts file: URLs", () => {
    expect(resolveLocalUrl("file:./temp-e2e.db")).toBe("file:./temp-e2e.db");
  });

  it("rejects remote URLs", () => {
    expect(() => resolveLocalUrl("libsql://prod.turso.io")).toThrow(/Refusing to seed/);
    expect(() => resolveLocalUrl("https://prod.turso.io")).toThrow(/Refusing to seed/);
  });
});

describe("splitReps", () => {
  it("keeps the exact total", () => {
    for (const total of [150, 164, 213, 7]) {
      const reps = splitReps(total, [0.14, 0.2, 0.22, 0.16, 0.18, 0.1]);
      expect(reps).toHaveLength(6);
      expect(reps.reduce((a, b) => a + b, 0)).toBe(total);
    }
  });
});

describe("seedDatabase", () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
  });
  afterAll(() => temp.cleanup());

  it("seeds the catalog from the static data", async () => {
    expect(await temp.db.select().from(categories)).toHaveLength(3);
    expect(await temp.db.select().from(exercises)).toHaveLength(18);
    const [bronce] = await temp.db.select().from(categories).where(eq(categories.id, "bronce"));
    expect(bronce.tiebreakExerciseId).toBe(catalog.categories[0].tiebreakExerciseId);
  });

  it("creates demo users with a working password", async () => {
    const rows = await temp.db.select().from(users);
    expect(rows.map((u) => u.email).sort()).toEqual([
      "admin@demo.local",
      "atleta2@demo.local",
      "atleta@demo.local",
    ]);
    const admin = rows.find((u) => u.email === "admin@demo.local");
    expect(admin?.role).toBe("admin");
    expect(await verifyPassword(DEMO_PASSWORD, admin!.passwordHash!)).toBe(true);
  });

  it("gives the athlete a Bronce to Plata history with snapshots", async () => {
    const rows = await temp.db.select().from(sessions).where(eq(sessions.userId, "demo-atleta"));
    expect(rows).toHaveLength(15);
    expect(rows.filter((s) => s.categoryId === "plata")).toHaveLength(4);
    const first = rows.find((s) => s.date === "2026-04-10")!;
    expect(first.totalReps).toBe(150);
    expect(first.bodyWeightKg).toBe(78.5);
    const results = await temp.db
      .select()
      .from(stationResults)
      .where(eq(stationResults.sessionId, first.id));
    expect(results).toHaveLength(6);
    expect(results.reduce((sum, r) => sum + (r.reps ?? 0), 0)).toBe(150);
  });

  it("is idempotent", async () => {
    const before = {
      users: (await temp.db.select().from(users)).length,
      sessions: (await temp.db.select().from(sessions)).length,
      results: (await temp.db.select().from(stationResults)).length,
    };
    await seedDatabase(temp.db, { bcryptRounds: 4 });
    expect((await temp.db.select().from(users)).length).toBe(before.users);
    expect((await temp.db.select().from(sessions)).length).toBe(before.sessions);
    expect((await temp.db.select().from(stationResults)).length).toBe(before.results);
  });
});
