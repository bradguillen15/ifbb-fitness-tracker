import { describe, expect, it } from "vitest";
import {
  createTeamSchema,
  createTeamSessionSchema,
  inviteMemberSchema,
  linkableQuerySchema,
  setMemberRoleSchema,
} from "./teamSchema";

describe("teamSchema", () => {
  it("trims the team name and carries no sex or category", () => {
    expect(createTeamSchema.parse({ name: "  Alpha  ", categoryId: "oro", sex: "female" })).toEqual({ name: "Alpha" });
    expect(createTeamSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createTeamSchema.safeParse({ name: "A".repeat(61) }).success).toBe(false);
  });

  it("needs a real ISO date for a team session, which has no category", () => {
    const base = { teamId: "t", name: "" };
    expect(createTeamSessionSchema.parse({ ...base, date: "2026-12-01" })).toEqual({ teamId: "t", date: "2026-12-01", name: null });
    expect(createTeamSessionSchema.parse({ ...base, categoryId: "oro", date: "2026-12-01" })).not.toHaveProperty("categoryId");
    expect(createTeamSessionSchema.safeParse({ ...base, date: "2026-02-31" }).success).toBe(false);
    expect(createTeamSessionSchema.safeParse({ ...base, date: "01/12/2026" }).success).toBe(false);
  });

  it("accepts only subleader or member as the role to assign, never leader", () => {
    const base = { teamId: "t", userId: "u" };
    expect(setMemberRoleSchema.parse({ ...base, role: "subleader" }).role).toBe("subleader");
    expect(setMemberRoleSchema.parse({ ...base, role: "member" }).role).toBe("member");
    expect(setMemberRoleSchema.safeParse({ ...base, role: "leader" }).success).toBe(false);
    expect(setMemberRoleSchema.safeParse({ ...base, role: "admin" }).success).toBe(false);
    expect(setMemberRoleSchema.safeParse({ ...base }).success).toBe(false);
    expect(setMemberRoleSchema.safeParse({ teamId: "", userId: "u", role: "member" }).success).toBe(false);
  });

  it("looks up linkable team sessions by date alone", () => {
    expect(linkableQuerySchema.parse({ date: "2026-12-01", categoryId: "oro" })).toEqual({ date: "2026-12-01" });
    expect(linkableQuerySchema.safeParse({ date: "x" }).success).toBe(false);
  });

  it("normalizes the invited email and rejects anything that is not one", () => {
    expect(inviteMemberSchema.parse({ teamId: "t", email: "  Atleta2@Demo.LOCAL " }).email).toBe("atleta2@demo.local");
    expect(inviteMemberSchema.safeParse({ teamId: "t", email: "not-an-email" }).success).toBe(false);
    expect(inviteMemberSchema.safeParse({ teamId: "t", email: "" }).success).toBe(false);
    expect(inviteMemberSchema.safeParse({ teamId: "t", email: `${"a".repeat(120)}@x.io` }).success).toBe(false);
    expect(inviteMemberSchema.safeParse({ teamId: "", email: "a@b.co" }).success).toBe(false);
  });
});
