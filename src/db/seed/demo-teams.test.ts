import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { rankAttendees } from "@/domain/teams";
import { verifyPassword } from "@/server/auth/password";
import { TeamsRepository } from "@/server/data/teamsRepository";
import { deleteTeamStatements } from "@/server/data/teamAccount";
import { createTempDb, type TempDb } from "@/test/tempDb";
import * as schema from "../schema";
import { rateLimits, sessions, teamInvitations, teamMembers, teamSessions, teams, users } from "../schema";
import { DEMO_PASSWORD } from "./demo-data";
import { DEMO_TEAM_USERS } from "./demo-team-data";
import { listDemoTeamRoles, seedDemoTeams } from "./demo-teams";
import { runLocalSeed } from "./local";
import { seedDatabase } from "./seed";

const ROUNDS = 4;
const TEAM_1 = "demo-team-1";
const TEAM_2 = "demo-team-2";

describe("demo teams seed", () => {
  let temp: TempDb;
  const passwordHash = "unused-in-this-test";
  const repo = (userId: string) => new TeamsRepository(temp.db, userId);
  const roles = async (teamId: string) =>
    Object.fromEntries(
      (await temp.db.select().from(teamMembers).where(eq(teamMembers.teamId, teamId))).map((m) => [m.userId, m.role]),
    );
  const counts = async () => ({
    users: (await temp.db.select().from(users)).length,
    teams: (await temp.db.select().from(teams)).length,
    members: (await temp.db.select().from(teamMembers)).length,
    invitations: (await temp.db.select().from(teamInvitations)).length,
    teamSessions: (await temp.db.select().from(teamSessions)).length,
    sessions: (await temp.db.select().from(sessions)).length,
  });

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: ROUNDS });
  });
  afterAll(() => temp.cleanup());

  it("is not part of the base seed: the e2e suite and the unit tests keep today's data", async () => {
    expect(await temp.db.select().from(teams)).toEqual([]);
    expect((await temp.db.select().from(users)).map((u) => u.id).sort()).toEqual(["demo-admin", "demo-atleta", "demo-atleta2"]);
  });

  it("creates the extra accounts and the two teams with their roles and a pending invitation", async () => {
    await seedDemoTeams(temp.db, passwordHash);
    const accounts = await temp.db.select({ email: users.email }).from(users);
    expect(accounts.map((u) => u.email)).toEqual(expect.arrayContaining(DEMO_TEAM_USERS.map((u) => u.email)));
    expect(DEMO_TEAM_USERS.every((u) => u.email.endsWith("@demo.local"))).toBe(true);

    expect(await roles(TEAM_1)).toEqual({
      "demo-atleta": "leader",
      "demo-sublider": "subleader",
      "demo-atleta2": "member",
      "demo-miembro": "member",
      "demo-miembro2": "member",
    });
    // The same two accounts in other roles.
    expect(await roles(TEAM_2)).toEqual({ "demo-atleta2": "leader", "demo-atleta": "member" });

    const [invitation] = await temp.db.select().from(teamInvitations);
    expect(invitation).toMatchObject({ teamId: TEAM_1, userId: "demo-invitado", invitedBy: "demo-sublider", status: "pending" });
    // The invitee sees it, and sees who actually invited.
    expect((await repo("demo-invitado").listMyInvitations()).map((i) => [i.teamName, i.inviterName])).toEqual([
      ["Equipo Demo", "Sofía Sublíder"],
    ]);
    // Members list order: leader, sub-leader, members.
    expect((await repo("demo-atleta").getTeam(TEAM_1)).members.map((m) => m.role)).toEqual([
      "leader",
      "subleader",
      "member",
      "member",
      "member",
    ]);
  });

  it("gives the first team three team sessions in Nov/Dec 2026, one unnamed, with training and competition", async () => {
    const list = await repo("demo-atleta").listTeamSessions(TEAM_1);
    expect(list).toHaveLength(3);
    expect(list.every((s) => s.date >= "2026-11-01" && s.date <= "2026-12-12")).toBe(true);
    expect(list.filter((s) => s.name === null)).toHaveLength(1);
    const types = new Set<string>();
    for (const ts of list) {
      for (const a of (await repo("demo-atleta").getTeamSession(TEAM_1, ts.id)).attendees) types.add(a.type);
    }
    expect([...types].sort()).toEqual(["competition", "training"]);
  });

  it("mixes sex and category on one date, ties on reps, leaves one session incomplete and keeps a former member", async () => {
    const detailOf = async (date: string) => {
      const ts = (await repo("demo-atleta").listTeamSessions(TEAM_1)).find((s) => s.date === date);
      return repo("demo-atleta").getTeamSession(TEAM_1, ts!.id);
    };

    const first = await detailOf("2026-11-14");
    expect(new Set(first.attendees.map((a) => a.sex)).size).toBe(2);
    expect(new Set(first.attendees.map((a) => a.categoryId)).size).toBe(3);
    const { ranked } = rankAttendees(first.attendees);
    // Atleta Demo and Sofía tie on 171 and share the first place; the next one is third.
    expect(ranked.slice(0, 2).map((r) => [r.rank, r.totalReps])).toEqual([[1, 171], [1, 171]]);
    expect(ranked[2].rank).toBe(3);
    // Ernesto left the team (he has no membership) but is in the record.
    const former = first.attendees.filter((a) => a.former);
    expect(former.map((a) => a.userId)).toEqual(["demo-exmiembro"]);
    expect(await roles(TEAM_1)).not.toHaveProperty("demo-exmiembro");

    const second = await detailOf("2026-12-05");
    const incomplete = second.attendees.filter((a) => !a.complete);
    expect(incomplete.map((a) => a.userId)).toEqual(["demo-atleta2"]);
    expect(rankAttendees(second.attendees).unranked).toHaveLength(1);
    expect(rankAttendees(second.attendees).ranked.every((r) => r.userId !== "demo-atleta2")).toBe(true);

    const third = await detailOf("2026-12-10");
    expect(rankAttendees(third.attendees).ranked.map((r) => [r.rank, r.totalReps])).toEqual([
      [1, 186],
      [2, 160],
      [3, 139],
      [3, 139],
    ]);
    // Every attendee brings the six stations of their own category.
    for (const attendee of [...first.attendees, ...third.attendees]) expect(attendee.results).toHaveLength(6);
  });

  it("is idempotent", async () => {
    const before = await counts();
    await seedDemoTeams(temp.db, passwordHash);
    expect(await counts()).toEqual(before);
  });

  it("does not undo what was changed by hand: roles, removals, cancelled invitations and deleted sessions", async () => {
    // Play with team 1: dismiss the sub-leader, remove Mateo, cancel the invitation, delete a team session.
    await repo("demo-atleta").setMemberRole(TEAM_1, "demo-sublider", "member");
    await repo("demo-atleta").removeMember(TEAM_1, "demo-miembro");
    await repo("demo-atleta").cancelInvitation(TEAM_1, "demo-invitado");
    const [unnamed] = await temp.db.select().from(teamSessions).where(and(eq(teamSessions.teamId, TEAM_1), eq(teamSessions.date, "2026-12-05")));
    await repo("demo-atleta").deleteTeamSession(TEAM_1, unnamed.id);
    const before = await counts();

    await seedDemoTeams(temp.db, passwordHash);

    expect(await counts()).toEqual(before);
    expect(await roles(TEAM_1)).toMatchObject({ "demo-sublider": "member" });
    expect(await roles(TEAM_1)).not.toHaveProperty("demo-miembro");
    expect((await temp.db.select().from(teamInvitations))[0].status).toBe("cancelled");
    expect(await temp.db.select().from(teamSessions).where(eq(teamSessions.id, unnamed.id))).toEqual([]);
  });

  it("restores a deleted team with everything in it, links included, and leaves the other team alone", async () => {
    const team2Before = await roles(TEAM_2);
    await temp.db.batch(deleteTeamStatements(temp.db, TEAM_1) as [never, ...never[]]);
    expect(await temp.db.select().from(teams).where(eq(teams.id, TEAM_1))).toEqual([]);

    await seedDemoTeams(temp.db, passwordHash);

    expect((await roles(TEAM_1))["demo-sublider"]).toBe("subleader");
    expect(await roles(TEAM_1)).toHaveProperty("demo-miembro");
    expect(await roles(TEAM_2)).toEqual(team2Before);
    expect(await repo("demo-atleta").listTeamSessions(TEAM_1)).toHaveLength(3);
    // Every attendance is linked again: 6 + 4 + 4 attendees over the three team sessions.
    const restored = await repo("demo-atleta").listTeamSessions(TEAM_1);
    expect(restored.reduce((sum, s) => sum + s.attendeeCount, 0)).toBe(14);
  });

  it("reports the roles of every demo account in the demo teams", async () => {
    const byEmail = Object.fromEntries((await listDemoTeamRoles(temp.db)).map((u) => [u.email, u.teams]));
    expect(byEmail["atleta@demo.local"]).toEqual(["Equipo Demo: leader", "Equipo de Atleta Dos: member"]);
    expect(byEmail["atleta2@demo.local"]).toEqual(["Equipo Demo: member", "Equipo de Atleta Dos: leader"]);
    expect(byEmail["sublider@demo.local"]).toEqual(["Equipo Demo: subleader"]);
    expect(byEmail["exmiembro@demo.local"]).toEqual([]);
    expect(byEmail["admin@demo.local"]).toEqual([]);
  });
});

describe("runLocalSeed with demo teams", () => {
  let dir: string;
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "ifbb-demo-"));
  });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  function open(url: string) {
    const client = createClient({ url });
    return { client, db: drizzle(client, { schema }) };
  }

  it("seeds the teams only when asked, signs the demo password and clears the rate limits", async () => {
    const url = `file:${path.join(dir, "local.db")}`;
    const base = await runLocalSeed({ databaseUrl: url, reset: true, bcryptRounds: ROUNDS });
    expect(base.demoTeamRoles).toBeUndefined();
    expect(base.users).toHaveLength(3);
    let handle = open(url);
    expect(await handle.db.select().from(teams)).toEqual([]);
    await handle.db.insert(rateLimits).values({ key: "signin:email:demo", count: 99, windowStart: Date.now() });
    handle.client.close();

    const demo = await runLocalSeed({ databaseUrl: url, reset: false, bcryptRounds: ROUNDS, demoTeams: true });
    expect(demo.users.map((u) => u.email)).toContain("sublider@demo.local");
    // The count includes the sessions of the team sessions: Atleta Demo has 15 + 3 + 1.
    expect(demo.users.find((u) => u.email === "atleta@demo.local")?.sessionCount).toBe(19);
    expect(demo.demoTeamRoles?.find((u) => u.email === "atleta@demo.local")?.teams).toEqual([
      "Equipo Demo: leader",
      "Equipo de Atleta Dos: member",
    ]);
    handle = open(url);
    expect(await handle.db.select().from(rateLimits)).toEqual([]);
    expect(await handle.db.select().from(teams)).toHaveLength(2);
    const [sub] = await handle.db.select().from(users).where(eq(users.id, "demo-sublider"));
    expect(await verifyPassword(DEMO_PASSWORD, sub.passwordHash!)).toBe(true);
    handle.client.close();

    // Twice over the same file changes nothing.
    await runLocalSeed({ databaseUrl: url, reset: false, bcryptRounds: ROUNDS, demoTeams: true });
    handle = open(url);
    expect(await handle.db.select().from(teams)).toHaveLength(2);
    expect(await handle.db.select().from(teamMembers)).toHaveLength(7);
    handle.client.close();
  });
});
