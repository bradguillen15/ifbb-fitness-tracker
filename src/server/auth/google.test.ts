import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { isGoogleConfigured, upsertGoogleUser } from "./google";

describe("isGoogleConfigured", () => {
  it("needs both id and secret", () => {
    expect(isGoogleConfigured({})).toBe(false);
    expect(isGoogleConfigured({ AUTH_GOOGLE_ID: "id" })).toBe(false);
    expect(isGoogleConfigured({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: " " })).toBe(false);
    expect(isGoogleConfigured({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "secret" })).toBe(true);
  });
});

describe("upsertGoogleUser", () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
  });
  afterAll(() => temp.cleanup());

  it("rejects unverified or missing emails without creating a user", async () => {
    expect(await upsertGoogleUser(temp.db, { email: "x@gmail.com", email_verified: false })).toBeNull();
    expect(await upsertGoogleUser(temp.db, { email: "x@gmail.com" })).toBeNull();
    expect(await upsertGoogleUser(temp.db, { email: null, email_verified: true })).toBeNull();
    expect(await temp.db.select().from(users).where(eq(users.email, "x@gmail.com"))).toEqual([]);
  });

  it("creates a competitor without password or profile, with a lowercased email", async () => {
    const result = await upsertGoogleUser(temp.db, {
      email: "Nueva.Gmail@Gmail.com",
      email_verified: true,
      name: "Nueva Gmail",
    });
    expect(result?.role).toBe("competitor");
    const [row] = await temp.db.select().from(users).where(eq(users.email, "nueva.gmail@gmail.com"));
    expect(row).toMatchObject({
      id: result?.id,
      name: "Nueva Gmail",
      passwordHash: null,
      sex: null,
      mainCategory: null,
      role: "competitor",
      countryCode: "CR",
    });
  });

  it("falls back to the email local part when Google sends no name", async () => {
    await upsertGoogleUser(temp.db, { email: "sin.nombre@gmail.com", email_verified: true });
    const [row] = await temp.db.select().from(users).where(eq(users.email, "sin.nombre@gmail.com"));
    expect(row.name).toBe("sin.nombre");
  });

  it("links to an existing account by email, keeps its data and drops the unverified password", async () => {
    const result = await upsertGoogleUser(temp.db, {
      email: "ADMIN@demo.local",
      email_verified: true,
      name: "Other Name",
    });
    expect(result).toEqual({ id: "demo-admin", role: "admin", authVersion: 1 });
    const [row] = await temp.db.select().from(users).where(eq(users.id, "demo-admin"));
    expect(row.name).not.toBe("Other Name");
    // Pre-hijacking defense: the password set at (unverified) sign-up is removed.
    expect(row.passwordHash).toBeNull();
    // Sessions issued before the link are revoked by the version bump.
    expect(row.authVersion).toBe(1);
    expect(result?.authVersion).toBe(1);
  });

  it("does not bump the version when there is no password to remove", async () => {
    const profile = { email: "admin@demo.local", email_verified: true };
    const again = await upsertGoogleUser(temp.db, profile);
    expect(again?.authVersion).toBe(1);
    const [row] = await temp.db.select().from(users).where(eq(users.id, "demo-admin"));
    expect(row.authVersion).toBe(1);
    const created = await upsertGoogleUser(temp.db, { email: "fresh.version@gmail.com", email_verified: true });
    expect(created?.authVersion).toBe(0);
  });

  it("returns the same user for repeated and concurrent sign-ins", async () => {
    const profile = { email: "repetida@gmail.com", email_verified: true };
    const results = await Promise.all([upsertGoogleUser(temp.db, profile), upsertGoogleUser(temp.db, profile)]);
    expect(results[0]?.id).toBe(results[1]?.id);
    expect(await temp.db.select().from(users).where(eq(users.email, "repetida@gmail.com"))).toHaveLength(1);
  });
});
