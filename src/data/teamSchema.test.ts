import { describe, expect, it } from "vitest";
import { createTeamSchema, createTeamSessionSchema, inviteCodeSchema } from "./teamSchema";

describe("teamSchema", () => {
  it("trims the team name, defaults the sex to mixed and turns a blank category into none", () => {
    expect(createTeamSchema.parse({ name: "  Alpha  ", categoryId: "" })).toEqual({
      name: "Alpha",
      categoryId: null,
      sex: "mixed",
    });
    expect(createTeamSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createTeamSchema.safeParse({ name: "A".repeat(61) }).success).toBe(false);
    expect(createTeamSchema.safeParse({ name: "A", categoryId: "diamante" }).success).toBe(false);
    expect(createTeamSchema.safeParse({ name: "A", sex: "other" }).success).toBe(false);
  });

  it("needs a real ISO date and a known category for a team session", () => {
    const base = { teamId: "t", categoryId: "oro", name: "" };
    expect(createTeamSessionSchema.parse({ ...base, date: "2026-12-01" }).name).toBeNull();
    expect(createTeamSessionSchema.safeParse({ ...base, date: "2026-02-31" }).success).toBe(false);
    expect(createTeamSessionSchema.safeParse({ ...base, date: "01/12/2026" }).success).toBe(false);
    expect(createTeamSessionSchema.safeParse({ ...base, categoryId: "x", date: "2026-12-01" }).success).toBe(false);
  });

  it("only accepts base64url invite codes of a sane length", () => {
    expect(inviteCodeSchema.safeParse({ code: "A".repeat(24) }).success).toBe(true);
    expect(inviteCodeSchema.safeParse({ code: "short" }).success).toBe(false);
    expect(inviteCodeSchema.safeParse({ code: `${"A".repeat(23)}/` }).success).toBe(false);
    expect(inviteCodeSchema.safeParse({ code: "A".repeat(65) }).success).toBe(false);
  });
});
