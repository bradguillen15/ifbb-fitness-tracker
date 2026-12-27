import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { catalog as seedCatalog } from "@/data/catalog";
import { categories, exercises, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { CatalogConflictError, ForbiddenError, LastAdminError } from "@/server/admin/errors";
import { AdminRepository } from "./adminRepository";
import { DbRepository, InvalidDataError, NotFoundError } from "./dbRepository";
import { loadCatalog } from "./catalog";

const ADMIN = "demo-admin";
const ATLETA = "demo-atleta";

describe("AdminRepository", () => {
  let temp: TempDb;
  let admin: AdminRepository;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
    admin = new AdminRepository(temp.db, ADMIN);
  });
  afterAll(() => temp.cleanup());

  const activeIds = async (categoryId: "bronce" | "plata" | "oro") =>
    (await loadCatalog(temp.db)).categories.find((c) => c.id === categoryId)!.exercises.map((e) => e.id);

  describe("access control", () => {
    const calls: [string, (r: AdminRepository) => Promise<unknown>][] = [
      ["loadCatalog", (r) => r.loadCatalog()],
      [
        "updateExercise",
        (r) => r.updateExercise({ id: "oro-2", name: "Hacked", weightMaleKg: 1, weightFemaleKg: 1 }),
      ],
      [
        "replaceExercise",
        (r) => r.replaceExercise({ id: "oro-2", name: "Hacked", weightMaleKg: 1, weightFemaleKg: 1 }),
      ],
      [
        "reorderExercises",
        (r) =>
          r.reorderExercises({
            categoryId: "oro",
            exerciseIds: ["oro-2", "oro-1", "oro-3", "oro-4", "oro-5", "oro-6"],
          }),
      ],
      ["setTiebreak", (r) => r.setTiebreak({ categoryId: "oro", exerciseId: "oro-1" })],
      ["listUsers", (r) => r.listUsers()],
      ["setUserRole", (r) => r.setUserRole({ userId: ATLETA, role: "admin" })],
    ];

    it.each(calls)("%s refuses a guest", async (_name, call) => {
      await expect(call(new AdminRepository(temp.db, undefined))).rejects.toBeInstanceOf(ForbiddenError);
    });

    it.each(calls)("%s refuses a competitor", async (_name, call) => {
      await expect(call(new AdminRepository(temp.db, ATLETA))).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("changed nothing", async () => {
      expect(await loadCatalog(temp.db)).toEqual(seedCatalog);
      const [atleta] = await temp.db.select().from(users).where(eq(users.id, ATLETA));
      expect(atleta.role).toBe("competitor");
    });
  });

  describe("loadCatalog", () => {
    it("returns the active catalog and no retired exercises at first", async () => {
      expect(await admin.loadCatalog()).toEqual({ catalog: seedCatalog, retired: [] });
    });
  });

  describe("updateExercise", () => {
    it("changes the name and both weights, leaving the rest alone", async () => {
      await admin.updateExercise({ id: "oro-2", name: "Kettlebell squat and pull", weightMaleKg: 34, weightFemaleKg: 26 });
      const oro = (await loadCatalog(temp.db)).categories.find((c) => c.id === "oro")!;
      expect(oro.exercises[1]).toMatchObject({ id: "oro-2", order: 2, weightMaleKg: 34, weightFemaleKg: 26 });
      expect(oro.exercises[0].weightMaleKg).toBeNull();
    });

    it("accepts body weight (null) for both sexes", async () => {
      await admin.updateExercise({ id: "oro-2", name: "Kettlebell squat and pull", weightMaleKg: null, weightFemaleKg: null });
      const [row] = await temp.db.select().from(exercises).where(eq(exercises.id, "oro-2"));
      expect([row.weightMaleKg, row.weightFemaleKg]).toEqual([null, null]);
      await admin.updateExercise({ id: "oro-2", name: "Kettlebell squat and pull", weightMaleKg: 32, weightFemaleKg: 24 });
    });

    it("stores the photo url and credit, and clears them when omitted", async () => {
      const exercise = { id: "oro-2", name: "Kettlebell squat and pull", weightMaleKg: 32, weightFemaleKg: 24 };
      await admin.updateExercise({ ...exercise, imageUrl: "https://example.com/kb.jpg", imageCredit: "Photo by Ana" });
      let oro = (await loadCatalog(temp.db)).categories.find((c) => c.id === "oro")!;
      expect(oro.exercises[1]).toMatchObject({ imageUrl: "https://example.com/kb.jpg", imageCredit: "Photo by Ana" });
      expect(oro.exercises[0].imageUrl).toBeUndefined();

      await admin.updateExercise(exercise);
      oro = (await loadCatalog(temp.db)).categories.find((c) => c.id === "oro")!;
      expect(oro.exercises[1].imageUrl).toBeUndefined();
      expect(oro.exercises[1].imageCredit).toBeUndefined();
      const [row] = await temp.db.select().from(exercises).where(eq(exercises.id, "oro-2"));
      expect([row.imageUrl, row.imageCredit]).toEqual([null, null]);
    });

    it("refuses an unknown exercise", async () => {
      await expect(
        admin.updateExercise({ id: "nope", name: "x", weightMaleKg: null, weightFemaleKg: null }),
      ).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe("reorderExercises", () => {
    it("applies the new order and keeps station numbers 1..6", async () => {
      await admin.reorderExercises({
        categoryId: "bronce",
        exerciseIds: ["bronce-2", "bronce-1", "bronce-3", "bronce-4", "bronce-5", "bronce-6"],
      });
      const bronce = (await loadCatalog(temp.db)).categories.find((c) => c.id === "bronce")!;
      expect(bronce.exercises.map((e) => [e.id, e.order])).toEqual([
        ["bronce-2", 1],
        ["bronce-1", 2],
        ["bronce-3", 3],
        ["bronce-4", 4],
        ["bronce-5", 5],
        ["bronce-6", 6],
      ]);
    });

    it("refuses ids from another category, duplicates and incomplete lists", async () => {
      const bad = [
        ["bronce-1", "bronce-2", "bronce-3", "bronce-4", "bronce-5", "oro-1"],
        ["bronce-1", "bronce-1", "bronce-3", "bronce-4", "bronce-5", "bronce-6"],
        ["bronce-1", "bronce-2", "bronce-3", "bronce-4", "bronce-5"],
      ];
      for (const exerciseIds of bad) {
        await expect(admin.reorderExercises({ categoryId: "bronce", exerciseIds })).rejects.toBeInstanceOf(
          CatalogConflictError,
        );
      }
      expect(await activeIds("bronce")).toEqual(["bronce-2", "bronce-1", "bronce-3", "bronce-4", "bronce-5", "bronce-6"]);
    });
  });

  describe("setTiebreak", () => {
    it("changes the tie-break exercise of a category", async () => {
      await admin.setTiebreak({ categoryId: "plata", exerciseId: "plata-5" });
      const plata = (await loadCatalog(temp.db)).categories.find((c) => c.id === "plata")!;
      expect(plata.tiebreakExerciseId).toBe("plata-5");
    });

    it("refuses an exercise of another category, an unknown one or a deactivated one", async () => {
      await expect(admin.setTiebreak({ categoryId: "plata", exerciseId: "oro-1" })).rejects.toBeInstanceOf(
        CatalogConflictError,
      );
      await expect(admin.setTiebreak({ categoryId: "plata", exerciseId: "nope" })).rejects.toBeInstanceOf(
        CatalogConflictError,
      );
    });
  });

  describe("replaceExercise (deactivate + create)", () => {
    let newId: string;

    it("creates the new exercise in the same station and deactivates the old one", async () => {
      ({ id: newId } = await admin.replaceExercise({
        id: "plata-2",
        name: "Goblet squat",
        weightMaleKg: 24,
        weightFemaleKg: 16,
      }));
      const plata = (await loadCatalog(temp.db)).categories.find((c) => c.id === "plata")!;
      expect(plata.exercises).toHaveLength(6);
      expect(plata.exercises[1]).toEqual({
        id: newId,
        order: 2,
        name: "Goblet squat",
        weightMaleKg: 24,
        weightFemaleKg: 16,
      });
      expect(plata.exercises.map((e) => e.id)).not.toContain("plata-2");

      const { retired } = await admin.loadCatalog();
      expect(retired).toEqual([{ id: "plata-2", categoryId: "plata", name: "Jefferson squat" }]);
    });

    it("keeps recorded sessions with their old exercise and weight", async () => {
      const data = await new DbRepository(temp.db, ATLETA).load();
      const plataSessions = data.sessions.filter((s) => s.categoryId === "plata");
      expect(plataSessions.length).toBeGreaterThan(0);
      for (const session of plataSessions) {
        expect(session.results[1]).toMatchObject({ exerciseId: "plata-2", name: "Jefferson squat", weightKg: 60 });
      }
    });

    it("lets an existing session that used the old exercise still be edited", async () => {
      const repo = new DbRepository(temp.db, ATLETA);
      const [session] = (await repo.load()).sessions.filter((s) => s.categoryId === "plata");
      await expect(repo.upsertSession({ ...session, notes: "edited after the change" })).resolves.toBeUndefined();
      const [after] = (await repo.load()).sessions.filter((s) => s.id === session.id);
      expect(after.results[1]).toMatchObject({ exerciseId: "plata-2", name: "Jefferson squat", weightKg: 60 });
    });

    it("restores a deleted session that used the old exercise", async () => {
      const repo = new DbRepository(temp.db, ATLETA);
      const [session] = (await repo.load()).sessions.filter((s) => s.categoryId === "plata");
      await repo.deleteSession(session.id);
      await repo.restoreSession(session);
      expect((await repo.load()).sessions.find((s) => s.id === session.id)).toEqual(session);
      await expect(new DbRepository(temp.db, "demo-atleta2").restoreSession(session)).rejects.toThrow("not found");
    });

    it("refuses a NEW session that still uses the deactivated exercise", async () => {
      const repo = new DbRepository(temp.db, ATLETA);
      const [existing] = (await repo.load()).sessions.filter((s) => s.categoryId === "plata");
      await expect(repo.upsertSession({ ...existing, id: "stale-client-session" })).rejects.toBeInstanceOf(
        InvalidDataError,
      );
    });

    it("hands the tie-break over when the replaced exercise held it", async () => {
      const replaced = await admin.replaceExercise({ id: "oro-6", name: "Thrusters", weightMaleKg: 20, weightFemaleKg: 12 });
      const [oro] = await temp.db.select().from(categories).where(eq(categories.id, "oro"));
      expect(oro.tiebreakExerciseId).toBe(replaced.id);
    });

    it("can be applied repeatedly to the same station and keeps the circuit reorderable", async () => {
      const second = await admin.replaceExercise({ id: newId, name: "Front squat", weightMaleKg: 40, weightFemaleKg: 25 });
      const ids = await activeIds("plata");
      expect(ids).toHaveLength(6);
      expect(ids[1]).toBe(second.id);
      await admin.reorderExercises({ categoryId: "plata", exerciseIds: [...ids].reverse() });
      expect(await activeIds("plata")).toEqual([...ids].reverse());
    });

    it("refuses to replace an exercise that is already deactivated or unknown", async () => {
      await expect(
        admin.replaceExercise({ id: "plata-2", name: "x", weightMaleKg: null, weightFemaleKg: null }),
      ).rejects.toBeInstanceOf(NotFoundError);
      await expect(
        admin.updateExercise({ id: "plata-2", name: "x", weightMaleKg: null, weightFemaleKg: null }),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("refuses a deactivated exercise as tie-break", async () => {
      await expect(admin.setTiebreak({ categoryId: "plata", exerciseId: "plata-2" })).rejects.toBeInstanceOf(
        CatalogConflictError,
      );
    });
  });

  describe("user roles", () => {
    it("lists every user with their role", async () => {
      const list = await admin.listUsers();
      expect(list.find((u) => u.id === ADMIN)?.role).toBe("admin");
      expect(list.find((u) => u.id === ATLETA)).toMatchObject({ email: "atleta@demo.local", role: "competitor" });
      expect(list.map((u) => u.email)).toEqual([...list.map((u) => u.email)].sort());
    });

    it("grants admin, which then works for the new admin", async () => {
      await admin.setUserRole({ userId: ATLETA, role: "admin" });
      await expect(new AdminRepository(temp.db, ATLETA).listUsers()).resolves.toBeDefined();
    });

    it("lets an admin revoke themselves while another admin remains", async () => {
      await admin.setUserRole({ userId: ADMIN, role: "competitor" });
      await expect(admin.listUsers()).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("refuses to revoke the last admin, whoever asks", async () => {
      const remaining = new AdminRepository(temp.db, ATLETA);
      await expect(remaining.setUserRole({ userId: ATLETA, role: "competitor" })).rejects.toBeInstanceOf(LastAdminError);
      const [row] = await temp.db.select().from(users).where(eq(users.id, ATLETA));
      expect(row.role).toBe("admin");
    });

    it("is a no-op when the user already has the role, and refuses unknown users", async () => {
      const remaining = new AdminRepository(temp.db, ATLETA);
      await expect(remaining.setUserRole({ userId: ATLETA, role: "admin" })).resolves.toBeUndefined();
      await expect(remaining.setUserRole({ userId: "ghost", role: "admin" })).rejects.toBeInstanceOf(NotFoundError);
    });
  });
});
