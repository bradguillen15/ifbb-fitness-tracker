import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { exercises, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { createTempDb, type TempDb } from "@/test/tempDb";

const mocks = vi.hoisted(() => ({ userId: undefined as string | undefined, db: undefined as unknown }));

vi.mock("@/auth", () => ({ auth: async () => (mocks.userId ? { user: { id: mocks.userId } } : null) }));
vi.mock("@/db/client", () => ({ getDb: () => mocks.db }));

import {
  reorderExercisesAction,
  replaceExerciseAction,
  setTiebreakAction,
  setUserRoleAction,
  updateExerciseAction,
} from "./admin";

describe("admin Server Actions", () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb();
    mocks.db = temp.db;
    await seedDatabase(temp.db, { bcryptRounds: 4 });
  });
  afterAll(() => temp.cleanup());
  beforeEach(() => {
    mocks.userId = "demo-admin";
  });

  const update = { id: "oro-2", name: "Kettlebell squat and pull", weightMaleKg: 34, weightFemaleKg: 26 };

  it("refuses a guest and a competitor on every action", async () => {
    const attempts = [
      () => updateExerciseAction(update),
      () => replaceExerciseAction(update),
      () => reorderExercisesAction({ categoryId: "oro", exerciseIds: ["oro-1", "oro-2", "oro-3", "oro-4", "oro-5", "oro-6"] }),
      () => setTiebreakAction({ categoryId: "oro", exerciseId: "oro-1" }),
      () => setUserRoleAction({ userId: "demo-atleta", role: "admin" }),
    ];
    for (const who of [undefined, "demo-atleta"]) {
      mocks.userId = who;
      for (const attempt of attempts) expect(await attempt()).toEqual({ ok: false, error: "forbidden" });
    }
    const [row] = await temp.db.select().from(exercises).where(eq(exercises.id, "oro-2"));
    expect(row.weightMaleKg).toBe(32);
  });

  it("lets an admin edit an exercise", async () => {
    expect(await updateExerciseAction(update)).toEqual({ ok: true, data: undefined });
    const [row] = await temp.db.select().from(exercises).where(eq(exercises.id, "oro-2"));
    expect([row.weightMaleKg, row.weightFemaleKg]).toEqual([34, 26]);
  });

  it("rejects invalid input before touching the database", async () => {
    for (const bad of [
      { ...update, name: "" },
      { ...update, name: "x".repeat(500) },
      { ...update, weightMaleKg: -1 },
      { ...update, weightFemaleKg: 9999 },
      { ...update, weightMaleKg: "12" },
      { name: "no id" },
      null,
    ]) {
      expect(await updateExerciseAction(bad)).toEqual({ ok: false, error: "invalid" });
    }
    expect(await setUserRoleAction({ userId: "demo-atleta", role: "root" })).toEqual({ ok: false, error: "invalid" });
    expect(
      await reorderExercisesAction({ categoryId: "oro", exerciseIds: ["oro-1"] }),
    ).toEqual({ ok: false, error: "invalid" });
  });

  it("reports unknown targets and catalog conflicts as data", async () => {
    expect(await updateExerciseAction({ ...update, id: "nope" })).toEqual({ ok: false, error: "not_found" });
    expect(await setTiebreakAction({ categoryId: "oro", exerciseId: "plata-1" })).toEqual({ ok: false, error: "conflict" });
  });

  it("never trusts a role sent as input: it is not an accepted field", async () => {
    mocks.userId = "demo-atleta";
    expect(await updateExerciseAction({ ...update, role: "admin", actorId: "demo-admin" })).toEqual({
      ok: false,
      error: "forbidden",
    });
  });

  it("refuses to revoke the last admin and re-reads the role every call", async () => {
    expect(await setUserRoleAction({ userId: "demo-admin", role: "competitor" })).toEqual({ ok: false, error: "last_admin" });
    expect(await setUserRoleAction({ userId: "demo-atleta", role: "admin" })).toEqual({ ok: true, data: undefined });
    expect(await setUserRoleAction({ userId: "demo-admin", role: "competitor" })).toEqual({ ok: true, data: undefined });
    // The former admin is refused immediately, even though their session still says admin.
    mocks.userId = "demo-admin";
    expect(await updateExerciseAction(update)).toEqual({ ok: false, error: "forbidden" });
    const [row] = await temp.db.select().from(users).where(eq(users.id, "demo-admin"));
    expect(row.role).toBe("competitor");
  });
});
