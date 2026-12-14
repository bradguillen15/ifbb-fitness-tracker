import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { DEFAULT_COUNTRY_CODE } from "@/domain/country";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { verifyPassword } from "./password";
import { DbRateLimiter } from "@/server/security/rateLimit";
import { TOO_MANY_ATTEMPTS, nameFromEmail, registerUser, registerUserLimited } from "./register";

const valid = {
  email: "Nueva.Atleta@Correo.com ",
  password: "contraseña-segura",
};

describe("registerUser", () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
  });
  afterAll(() => temp.cleanup());

  it("creates a competitor without a profile, with a hashed password and a normalized email", async () => {
    const result = await registerUser(temp.db, valid, 4);
    expect(result.ok).toBe(true);
    const [row] = await temp.db.select().from(users).where(eq(users.email, "nueva.atleta@correo.com"));
    expect(row.name).toBe("nueva.atleta");
    expect(row.role).toBe("competitor");
    expect(row.sex).toBeNull();
    expect(row.mainCategory).toBeNull();
    expect(row.countryCode).toBe(DEFAULT_COUNTRY_CODE);
    expect(row.passwordHash).not.toContain("contraseña");
    expect(await verifyPassword("contraseña-segura", row.passwordHash!)).toBe(true);
  });

  it("rejects passwords over 72 UTF-8 bytes, counting bytes and not characters", async () => {
    const ok = await registerUser(temp.db, { email: "bytes.ok@correo.com", password: "a".repeat(72) }, 4);
    expect(ok.ok).toBe(true);
    // 40 characters, 80 bytes.
    const tooLong = await registerUser(temp.db, { email: "bytes.no@correo.com", password: "ñ".repeat(40) }, 4);
    expect(tooLong).toMatchObject({ ok: false, fieldErrors: { password: "password_too_long" } });
  });

  it("reports a duplicate email in Spanish", async () => {
    const result = await registerUser(temp.db, { ...valid, email: "atleta@demo.local" }, 4);
    expect(result).toEqual({
      ok: false,
      fieldErrors: { email: "email_taken" },
    });
  });

  it("reports a duplicate email when two registrations race", async () => {
    const input = { email: "carrera@correo.com", password: "contraseña-segura" };
    const results = await Promise.all([registerUser(temp.db, input, 4), registerUser(temp.db, input, 4)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({
      ok: false,
      fieldErrors: { email: "email_taken" },
    });
  });

  it("validates email and password", async () => {
    const result = await registerUser(temp.db, { email: "no-es-correo", password: "123" }, 4);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fieldErrors).sort()).toEqual(["email", "password"]);
  });
});

describe("registerUserLimited", () => {
  it("allows 5 well-formed attempts per IP per window, then blocks even before the duplicate check", async () => {
    const temp = await createTempDb();
    try {
      await seedDatabase(temp.db, { bcryptRounds: 4 });
      const limiter = new DbRateLimiter(temp.db);
      const dup = { email: "atleta@demo.local", password: "contraseña-segura" };
      for (let i = 0; i < 5; i++) {
        const r = await registerUserLimited(temp.db, limiter, "9.9.9.9", dup, 4);
        expect(r).toEqual({ ok: false, fieldErrors: { email: "email_taken" } });
      }
      expect(await registerUserLimited(temp.db, limiter, "9.9.9.9", dup, 4)).toEqual({
        ok: false,
        fieldErrors: {},
        formError: TOO_MANY_ATTEMPTS,
      });
      // Another IP is unaffected; malformed input is never counted.
      const other = await registerUserLimited(temp.db, limiter, "8.8.8.8", { email: "libre@correo.com", password: "contraseña-segura" }, 4);
      expect(other.ok).toBe(true);
      for (let i = 0; i < 10; i++) await registerUserLimited(temp.db, limiter, "7.7.7.7", { email: "x", password: "1" }, 4);
      expect((await registerUserLimited(temp.db, limiter, "7.7.7.7", { email: "otro@correo.com", password: "contraseña-segura" }, 4)).ok).toBe(true);
    } finally {
      temp.cleanup();
    }
  });
});

describe("nameFromEmail", () => {
  it("uses the local part", () => {
    expect(nameFromEmail("ana.perez@x.com")).toBe("ana.perez");
  });
});
