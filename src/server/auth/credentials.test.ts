import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { seedDatabase } from "@/db/seed/seed";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { DbRateLimiter } from "@/server/security/rateLimit";
import { authenticateCredentials } from "./credentials";
import { SIGN_IN_EMAIL_RULE } from "@/server/security/rules";
import * as password from "./password";

describe("authenticateCredentials", () => {
  let temp: TempDb;
  let limiter: DbRateLimiter;

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
    limiter = new DbRateLimiter(temp.db);
  });
  afterAll(() => temp.cleanup());

  const attempt = (email: string, pass: string, ip: string) =>
    authenticateCredentials(temp.db, limiter, { email, password: pass }, ip);

  it("signs in with valid credentials, normalizing the email", async () => {
    const user = await attempt(" ADMIN@demo.local ", "password", "10.0.0.1");
    expect(user).toMatchObject({ id: "demo-admin", role: "admin" });
  });

  it("returns null for wrong password and unknown email, comparing a hash in both cases", async () => {
    const spy = vi.spyOn(password, "verifyPassword");
    expect(await attempt("atleta@demo.local", "wrong", "10.0.0.2")).toBeNull();
    expect(await attempt("nadie@demo.local", "wrong", "10.0.0.2")).toBeNull();
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it("blocks an email after 5 failures even with the right password, without affecting other emails", async () => {
    for (let i = 0; i < 5; i++) expect(await attempt("atleta@demo.local", "bad", `10.1.0.${i}`)).toBeNull();
    expect(await attempt("atleta@demo.local", "password", "10.1.0.9")).toBeNull();
    expect(await attempt("admin@demo.local", "password", "10.1.0.9")).not.toBeNull();
  });

  it("blocks an IP after 20 failures across emails", async () => {
    for (let i = 0; i < 20; i++) expect(await attempt(`x${i}@demo.local`, "bad", "10.2.0.1")).toBeNull();
    expect(await attempt("admin@demo.local", "password", "10.2.0.1")).toBeNull();
  });

  it("lets at most the email limit of parallel wrong-password attempts reach bcrypt", async () => {
    const spy = vi.spyOn(password, "verifyPassword");
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) => attempt("race@demo.local", "bad", `10.4.0.${i}`)),
    );
    expect(results.every((r) => r === null)).toBe(true);
    expect(spy).toHaveBeenCalledTimes(SIGN_IN_EMAIL_RULE.limit);
    spy.mockRestore();
  });

  it("rejects a password over 72 bytes before any lookup or compare", async () => {
    const spy = vi.spyOn(password, "verifyPassword");
    expect(await attempt("admin@demo.local", "ñ".repeat(40), "10.5.0.1")).toBeNull();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("clears the email counter on success", async () => {
    for (let i = 0; i < 3; i++) await attempt("admin@demo.local", "bad", "10.3.0.1");
    expect(await attempt("admin@demo.local", "password", "10.3.0.1")).not.toBeNull();
    for (let i = 0; i < 3; i++) await attempt("admin@demo.local", "bad", "10.3.0.2");
    expect(await attempt("admin@demo.local", "password", "10.3.0.2")).not.toBeNull();
  });
});
