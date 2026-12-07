import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { ForbiddenError } from "./errors";
import { assertAdmin, isAdmin } from "./guard";

describe("assertAdmin", () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
  });
  afterAll(() => temp.cleanup());

  it("accepts an admin", async () => {
    await expect(assertAdmin(temp.db, "demo-admin")).resolves.toEqual({ id: "demo-admin" });
    await expect(isAdmin(temp.db, "demo-admin")).resolves.toBe(true);
  });

  it("refuses a guest (no user id)", async () => {
    await expect(assertAdmin(temp.db, undefined)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(assertAdmin(temp.db, "")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(isAdmin(temp.db, null)).resolves.toBe(false);
  });

  it("refuses a competitor", async () => {
    await expect(assertAdmin(temp.db, "demo-atleta")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(isAdmin(temp.db, "demo-atleta")).resolves.toBe(false);
  });

  it("refuses an unknown (e.g. deleted) user", async () => {
    await expect(assertAdmin(temp.db, "ghost")).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("reads the role from the database on every call", async () => {
    await temp.db.update(users).set({ role: "competitor" }).where(eq(users.id, "demo-admin"));
    await expect(assertAdmin(temp.db, "demo-admin")).rejects.toBeInstanceOf(ForbiddenError);
    await temp.db.update(users).set({ role: "admin" }).where(eq(users.id, "demo-admin"));
    await expect(assertAdmin(temp.db, "demo-admin")).resolves.toBeDefined();
  });
});
