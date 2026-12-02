import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { verifyPassword } from "./password";
import { nameFromEmail, registerUser } from "./register";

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
    expect(row.passwordHash).not.toContain("contraseña");
    expect(await verifyPassword("contraseña-segura", row.passwordHash!)).toBe(true);
  });

  it("reports a duplicate email in Spanish", async () => {
    const result = await registerUser(temp.db, { ...valid, email: "atleta@demo.local" }, 4);
    expect(result).toEqual({
      ok: false,
      fieldErrors: { email: "Ya existe una cuenta con este correo." },
    });
  });

  it("reports a duplicate email when two registrations race", async () => {
    const input = { email: "carrera@correo.com", password: "contraseña-segura" };
    const results = await Promise.all([registerUser(temp.db, input, 4), registerUser(temp.db, input, 4)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({
      ok: false,
      fieldErrors: { email: "Ya existe una cuenta con este correo." },
    });
  });

  it("validates email and password", async () => {
    const result = await registerUser(temp.db, { email: "no-es-correo", password: "123" }, 4);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fieldErrors).sort()).toEqual(["email", "password"]);
  });
});

describe("nameFromEmail", () => {
  it("uses the local part", () => {
    expect(nameFromEmail("ana.perez@x.com")).toBe("ana.perez");
  });
});
