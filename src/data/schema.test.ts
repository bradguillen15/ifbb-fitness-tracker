import { describe, expect, it } from "vitest";
import { makeSession, repsFor } from "@/test/fixtures";
import { profileSchema, sessionSchema } from "./schema";

const session = makeSession("1", "2026-11-01", "plata", repsFor(120));

describe("input bounds", () => {
  it("accepts a normal session", () => {
    expect(sessionSchema.safeParse(session).success).toBe(true);
  });

  it("rejects oversized notes, ids, names, weights and reps", () => {
    const bad = (patch: object) => sessionSchema.safeParse({ ...session, ...patch }).success;
    expect(bad({ notes: "x".repeat(1001) })).toBe(false);
    expect(bad({ notes: "x".repeat(1000) })).toBe(true);
    expect(bad({ id: "x".repeat(65) })).toBe(false);
    expect(bad({ bodyWeightKg: 501 })).toBe(false);
    const results = (patch: object) => session.results.map((r, i) => (i === 0 ? { ...r, ...patch } : r));
    expect(bad({ results: results({ name: "x".repeat(121) }) })).toBe(false);
    expect(bad({ results: results({ weightKg: 501 }) })).toBe(false);
    expect(bad({ results: results({ reps: 1000 }) })).toBe(false);
    expect(bad({ results: results({ reps: 999 }) })).toBe(true);
  });

  it("allows an empty guest profile name but caps it at 60", () => {
    const base = { name: "", sex: "male", mainCategory: "oro", bodyWeights: [] };
    expect(profileSchema.safeParse(base).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, name: "x".repeat(61) }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, bodyWeights: [{ date: "2026-11-01", kg: 501 }] }).success).toBe(false);
  });

  it("bounds the optional height", () => {
    const base = { name: "", sex: "male", mainCategory: "oro", bodyWeights: [] };
    const ok = (heightCm?: number) => profileSchema.safeParse({ ...base, heightCm }).success;
    expect(ok()).toBe(true);
    expect(ok(100)).toBe(true);
    expect(ok(250)).toBe(true);
    expect(ok(99.9)).toBe(false);
    expect(ok(251)).toBe(false);
  });
});
