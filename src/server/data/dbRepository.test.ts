import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { catalog } from "@/data/catalog";
import { rateLimits, sessions, stationResults, users, weightEntries } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { getCategory } from "@/domain/catalog";
import { createSession } from "@/domain/session";
import type { Session } from "@/domain/types";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { LastAdminError } from "@/server/admin/errors";
import { DbRepository, InvalidDataError, NotFoundError } from "./dbRepository";

const ATLETA = "demo-atleta";
const ATLETA2 = "demo-atleta2";

function buildSession(id: string, date: string, reps = [10, 11, 12, 13, 14, 15]): Session {
  return createSession({
    id,
    date,
    category: getCategory(catalog, "bronce")!,
    type: "training",
    sex: "male",
    bodyWeightHistory: [],
    reps,
    notes: "",
  });
}

describe("DbRepository", () => {
  let temp: TempDb;
  let a: DbRepository;
  let b: DbRepository;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
    a = new DbRepository(temp.db, ATLETA);
    b = new DbRepository(temp.db, ATLETA2);
  });
  afterAll(() => temp.cleanup());

  describe("user scoping", () => {
    it("loads only the signed-in user's profile and sessions", async () => {
      const dataA = await a.load();
      const dataB = await b.load();
      expect(dataA.sessions).toHaveLength(15);
      expect(dataB.sessions).toHaveLength(4);
      expect(dataA.profile?.sex).toBe("male");
      expect(dataB.profile?.sex).toBe("female");
      const idsA = new Set(dataA.sessions.map((s) => s.id));
      expect(dataB.sessions.every((s) => !idsA.has(s.id))).toBe(true);
    });

    it("user A cannot update user B's session", async () => {
      const [victim] = (await b.load()).sessions;
      const attempt = { ...victim, notes: "hacked", totalReps: 999 };

      await expect(a.upsertSession(attempt)).rejects.toBeInstanceOf(NotFoundError);

      const [after] = (await b.load()).sessions.filter((s) => s.id === victim.id);
      expect(after).toEqual(victim);
      expect((await a.load()).sessions.some((s) => s.id === victim.id)).toBe(false);
    });

    it("user A cannot delete user B's session", async () => {
      const before = (await b.load()).sessions;
      await a.deleteSession(before[0].id);
      expect((await b.load()).sessions).toEqual(before);
    });
  });

  describe("sessions", () => {
    it("round-trips a session with its snapshots", async () => {
      const session = buildSession("round-trip", "2026-11-30");
      await a.upsertSession(session);
      const loaded = (await a.load()).sessions.find((s) => s.id === "round-trip");
      expect(loaded).toMatchObject({
        ...session,
        // Nearest weight entry on or before the date (2026-11-01).
        bodyWeightKg: 76.5,
      });
    });

    it("keeps stored snapshots when a session is edited", async () => {
      const original = (await a.load()).sessions.find((s) => s.id === "round-trip")!;
      await a.upsertSession({ ...original, notes: "edited", results: original.results.map((r, i) => ({ ...r, reps: i })) });
      const edited = (await a.load()).sessions.find((s) => s.id === "round-trip")!;
      expect(edited.notes).toBe("edited");
      expect(edited.totalReps).toBe(15);
      expect(edited.bodyWeightKg).toBe(76.5);
      expect(edited.results.map((r) => r.name)).toEqual(original.results.map((r) => r.name));
    });

    it("deletes a session and its results", async () => {
      await a.deleteSession("round-trip");
      expect((await a.load()).sessions.some((s) => s.id === "round-trip")).toBe(false);
      const left = await temp.db.select().from(stationResults).where(eq(stationResults.sessionId, "round-trip"));
      expect(left).toEqual([]);
    });

    it("rejects unknown exercises", async () => {
      const session = buildSession("bad-exercise", "2026-11-30");
      session.results[0] = { ...session.results[0], exerciseId: "nope-1" };
      await expect(a.upsertSession(session)).rejects.toBeInstanceOf(InvalidDataError);
    });
  });

  describe("profile", () => {
    it("keeps the body weights, and the name when the incoming one is empty", async () => {
      const before = (await b.load()).profile!;
      await b.saveProfile({ name: "", sex: "female", mainCategory: "plata" });
      const after = (await b.load()).profile!;
      expect(after.name).toBe(before.name);
      expect(after.mainCategory).toBe("plata");
      expect(after.bodyWeights).toEqual(before.bodyWeights);
    });

    it("adds, replaces, moves and deletes one weight without touching the rest", async () => {
      const before = (await a.load()).profile!.bodyWeights;
      const others = (await b.load()).profile!.bodyWeights;
      const added = async () => (await a.load()).profile!.bodyWeights.filter((w) => w.date >= "2026-12-20");

      await a.saveWeight({ date: "2026-12-20", kg: 80 });
      await a.saveWeight({ date: "2026-12-20", kg: 80.5 });
      await a.saveWeight({ date: "2026-12-21", kg: 79 });
      expect(await added()).toEqual([{ date: "2026-12-20", kg: 80.5 }, { date: "2026-12-21", kg: 79 }]);

      await a.saveWeight({ date: "2026-12-21", kg: 78 }, "2026-12-20");
      expect(await added()).toEqual([{ date: "2026-12-21", kg: 78 }]);

      await a.deleteWeight("2026-12-21");
      expect((await a.load()).profile!.bodyWeights).toEqual(before);
      expect((await b.load()).profile!.bodyWeights).toEqual(others);
    });
  });

  describe("height", () => {
    it("saves, loads and clears the optional height", async () => {
      const profile = (await b.load()).profile!;
      await b.saveProfile({ ...profile, heightCm: 168.5 });
      expect((await b.load()).profile?.heightCm).toBe(168.5);
      expect((await a.load()).profile?.heightCm).toBeUndefined();

      await b.saveProfile({ ...(await b.load()).profile!, heightCm: undefined });
      expect((await b.load()).profile).not.toHaveProperty("heightCm");
    });
  });

  describe("account without a profile", () => {
    it("loads a null profile until sex and category are saved, keeping the account name", async () => {
      await temp.db.insert(users).values({
        id: "fresh-user",
        name: "fresh.user",
        email: "fresh.user@e2e.test",
        passwordHash: null,
      });
      const fresh = new DbRepository(temp.db, "fresh-user");
      expect((await fresh.load()).profile).toBeNull();

      await fresh.saveProfile({ name: "", sex: "female", mainCategory: "oro" });
      expect((await fresh.load()).profile).toEqual({
        name: "fresh.user",
        sex: "female",
        mainCategory: "oro",
        bodyWeights: [],
      });
    });
  });

  describe("uploadGuestData (RF-26)", () => {
    it("dedupes by session id and merges body weights without overriding", async () => {
      const guest = [buildSession("guest-1", "2026-05-01"), buildSession("guest-2", "2026-05-02")];
      const bodyWeights = [
        { date: "2026-04-01", kg: 1 },
        { date: "2026-05-01", kg: 77 },
      ];

      const first = await a.uploadGuestData({ sessions: guest, bodyWeights });
      expect(first).toEqual({ inserted: 2, skipped: 0 });
      const again = await a.uploadGuestData({ sessions: guest, bodyWeights });
      expect(again).toEqual({ inserted: 0, skipped: 2 });

      const data = await a.load();
      expect(data.sessions.filter((s) => s.id.startsWith("guest-"))).toHaveLength(2);
      const weights = data.profile!.bodyWeights;
      expect(weights.find((w) => w.date === "2026-04-01")?.kg).toBe(78.5);
      expect(weights.find((w) => w.date === "2026-05-01")?.kg).toBe(77);
    });

    describe("guest profile", () => {
      const insertUser = (id: string, extra: { sex?: "male" | "female"; mainCategory?: string } = {}) =>
        temp.db.insert(users).values({ id, name: `${id}.name`, email: `${id}@e2e.test`, passwordHash: null, ...extra });

      it("fills a missing profile and keeps the account name", async () => {
        await insertUser("profile-new");
        const repo = new DbRepository(temp.db, "profile-new");
        await repo.uploadGuestData({
          sessions: [],
          bodyWeights: [],
          profile: { sex: "female", mainCategory: "oro" },
        });
        expect((await repo.load()).profile).toEqual({
          name: "profile-new.name",
          sex: "female",
          mainCategory: "oro",
          bodyWeights: [],
        });
      });

      it("carries the guest height into an account that has none, never overwriting one", async () => {
        await insertUser("profile-height");
        const repo = new DbRepository(temp.db, "profile-height");
        const guest = { sex: "male" as const, mainCategory: "oro" as const };
        await repo.uploadGuestData({ sessions: [], bodyWeights: [], profile: { ...guest, heightCm: 180 } });
        expect((await repo.load()).profile?.heightCm).toBe(180);
        await repo.uploadGuestData({ sessions: [], bodyWeights: [], profile: { ...guest, heightCm: 190 } });
        expect((await repo.load()).profile?.heightCm).toBe(180);
      });

      it("does not overwrite an existing profile", async () => {
        const before = (await a.load()).profile!;
        await a.uploadGuestData({
          sessions: [],
          bodyWeights: [],
          profile: { sex: before.sex === "male" ? "female" : "male", mainCategory: "oro" },
        });
        const after = (await a.load()).profile!;
        expect(after.sex).toBe(before.sex);
        expect(after.mainCategory).toBe(before.mainCategory);
        expect(after.name).toBe(before.name);
      });

      it("works without a profile and leaves the account without one", async () => {
        await insertUser("profile-none");
        const repo = new DbRepository(temp.db, "profile-none");
        await repo.uploadGuestData({ sessions: [buildSession("none-1", "2026-08-01")], bodyWeights: [] });
        const data = await repo.load();
        expect(data.profile).toBeNull();
        expect(data.sessions).toHaveLength(1);
      });
    });

    it("accepts duplicate session ids and duplicate weight dates inside one upload (last wins)", async () => {
      const first = { ...buildSession("dup-1", "2026-07-01"), notes: "first" };
      const last = { ...buildSession("dup-1", "2026-07-01"), notes: "last" };
      const result = await a.uploadGuestData({
        sessions: [first, last],
        bodyWeights: [
          { date: "2026-07-01", kg: 70 },
          { date: "2026-07-01", kg: 71 },
        ],
      });
      expect(result).toEqual({ inserted: 1, skipped: 1 });
      const data = await a.load();
      expect(data.sessions.filter((s) => s.id === "dup-1").map((s) => s.notes)).toEqual(["last"]);
      expect(data.profile!.bodyWeights.find((w) => w.date === "2026-07-01")?.kg).toBe(71);
    });

    it("never overwrites another user's session that shares an id", async () => {
      const [victim] = (await b.load()).sessions;
      const clash = { ...buildSession(victim.id, "2026-06-01"), notes: "clash" };
      const result = await a.uploadGuestData({ sessions: [clash], bodyWeights: [] });
      expect(result.inserted).toBe(1);
      expect((await b.load()).sessions.find((s) => s.id === victim.id)).toEqual(victim);
      expect((await a.load()).sessions.some((s) => s.notes === "clash")).toBe(true);
    });
  });

  describe("deleteAccount", () => {
    it("removes the user and all their rows, and nothing from other users", async () => {
      await temp.db.insert(users).values({ id: "leaving", name: "leaving", email: "leaving@e2e.test", passwordHash: null });
      const leaving = new DbRepository(temp.db, "leaving");
      await leaving.saveProfile({
        name: "",
        sex: "male",
        mainCategory: "bronce",
      });
      await leaving.saveWeight({ date: "2026-12-01", kg: 80 });
      await leaving.upsertSession(buildSession("leaving-1", "2026-12-02"));
      await temp.db.insert(rateLimits).values([
        { key: "signin:email:leaving@e2e.test", count: 2, windowStart: Date.now() },
        { key: "signin:email:atleta@demo.local", count: 1, windowStart: Date.now() },
      ]);
      const othersBefore = await b.load();
      const sessionsBefore = (await a.load()).sessions.length;

      await leaving.deleteAccount();

      expect(await temp.db.select().from(users).where(eq(users.id, "leaving"))).toEqual([]);
      expect(await temp.db.select().from(sessions).where(eq(sessions.userId, "leaving"))).toEqual([]);
      expect(await temp.db.select().from(stationResults).where(eq(stationResults.sessionId, "leaving-1"))).toEqual([]);
      expect(await temp.db.select().from(weightEntries).where(eq(weightEntries.userId, "leaving"))).toEqual([]);
      const keys = (await temp.db.select().from(rateLimits)).map((r) => r.key);
      expect(keys).not.toContain("signin:email:leaving@e2e.test");
      expect(keys).toContain("signin:email:atleta@demo.local");
      expect(await b.load()).toEqual(othersBefore);
      expect((await a.load()).sessions).toHaveLength(sessionsBefore);
      await expect(leaving.load()).rejects.toBeInstanceOf(NotFoundError);
    });

    it("refuses the last admin, and lets one of two leave", async () => {
      const admin = new DbRepository(temp.db, "demo-admin");
      await expect(admin.deleteAccount()).rejects.toBeInstanceOf(LastAdminError);
      const [kept] = await temp.db.select({ role: users.role }).from(users).where(eq(users.id, "demo-admin"));
      expect(kept.role).toBe("admin");

      await temp.db.insert(users).values({ id: "admin-2", name: "admin 2", email: "admin2@e2e.test", role: "admin" });
      await new DbRepository(temp.db, "admin-2").deleteAccount();
      expect(await temp.db.select().from(users).where(eq(users.id, "admin-2"))).toEqual([]);
    });

    it("refuses an unknown user without touching anything", async () => {
      await expect(new DbRepository(temp.db, "nobody").deleteAccount()).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  it("leaves other users' weight entries alone", async () => {
    const rows = await temp.db.select().from(weightEntries).where(eq(weightEntries.userId, "demo-admin"));
    expect(rows).toEqual([]);
    const all = await temp.db.select().from(sessions);
    expect(all.length).toBeGreaterThan(0);
  });
});
