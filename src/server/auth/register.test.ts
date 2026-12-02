import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { verifyPassword } from "./password";
import { registerUser } from "./register";

const valid = {
  name: "Nueva Atleta",
  username: "Nueva_01",
  email: "Nueva@Correo.com ",
  password: "contraseña-segura",
  sex: "female",
  mainCategory: "plata",
};

describe("registerUser", () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
  });
  afterAll(() => temp.cleanup());

  it("creates a competitor with a hashed password and normalized email/username", async () => {
    const result = await registerUser(temp.db, valid, 4);
    expect(result.ok).toBe(true);
    const [row] = await temp.db.select().from(users).where(eq(users.email, "nueva@correo.com"));
    expect(row.username).toBe("nueva_01");
    expect(row.role).toBe("competitor");
    expect(row.passwordHash).not.toContain("contraseña");
    expect(await verifyPassword("contraseña-segura", row.passwordHash)).toBe(true);
  });

  it("reports duplicate email and username in Spanish", async () => {
    const result = await registerUser(
      temp.db,
      { ...valid, email: "atleta@demo.local", username: "atleta" },
      4,
    );
    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        email: "Ya existe una cuenta con este correo.",
        username: "Este usuario ya está en uso.",
      },
    });
  });

  it("validates every required field", async () => {
    const result = await registerUser(
      temp.db,
      { name: "", username: "x", email: "no-es-correo", password: "123", sex: "", mainCategory: "" },
      4,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.fieldErrors).sort()).toEqual(
        ["email", "mainCategory", "name", "password", "sex", "username"].sort(),
      );
    }
  });
});
