import { describe, expect, it } from "vitest";
import { createTeamSchema, createTeamSessionSchema, inviteMemberSchema } from "./teamSchema";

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

  it("normalizes the invited email and rejects anything that is not one", () => {
    expect(inviteMemberSchema.parse({ teamId: "t", email: "  Atleta2@Demo.LOCAL " }).email).toBe("atleta2@demo.local");
    expect(inviteMemberSchema.safeParse({ teamId: "t", email: "not-an-email" }).success).toBe(false);
    expect(inviteMemberSchema.safeParse({ teamId: "t", email: "" }).success).toBe(false);
    expect(inviteMemberSchema.safeParse({ teamId: "t", email: `${"a".repeat(120)}@x.io` }).success).toBe(false);
    expect(inviteMemberSchema.safeParse({ teamId: "", email: "a@b.co" }).success).toBe(false);
  });
});
