import { and, asc, eq, inArray } from "drizzle-orm";
import { DEFAULT_COUNTRY_CODE } from "@/domain/country";
import type { Db } from "../client";
import { teamInvitations, teamMembers, teamSessions, teams, users, sessions } from "../schema";
import { DEMO_USERS, SESSION_SPLIT, splitReps, type DemoUser } from "./demo-data";
import {
  DEMO_TEAMS,
  DEMO_TEAM_EPOCH_MS,
  DEMO_TEAM_USERS,
  type DemoAttendance,
  type DemoTeam,
} from "./demo-team-data";
import { insertDemoSession, insertDemoUser } from "./seed";

const DAY_MS = 24 * 60 * 60 * 1000;

const teamSessionId = (team: DemoTeam, key: string) => `${team.id}-ts-${key}`;
const sessionId = (team: DemoTeam, key: string, userId: string) => `${userId}-${team.id}-${key}`;

function repsOf(attendance: DemoAttendance): (number | null)[] {
  if (attendance.reps) return attendance.reps;
  return splitReps(attendance.total ?? 0, SESSION_SPLIT[attendance.categoryId]);
}

/**
 * Creates a demo team with its members, pending invitations, team sessions and the sessions that
 * attended them. Called only when the team row is missing: the team belongs to whoever plays with
 * it afterwards.
 */
async function createDemoTeam(db: Db, team: DemoTeam, accounts: Map<string, DemoUser>) {
  await db.insert(teams).values({
    id: team.id,
    name: team.name,
    countryCode: DEFAULT_COUNTRY_CODE,
    createdAt: new Date(DEMO_TEAM_EPOCH_MS),
  });
  for (const [index, member] of team.members.entries()) {
    await db.insert(teamMembers).values({
      teamId: team.id,
      userId: member.userId,
      role: member.role,
      joinedAt: new Date(DEMO_TEAM_EPOCH_MS + (index + 1) * DAY_MS),
    });
  }
  for (const [index, invitation] of team.invitations.entries()) {
    await db.insert(teamInvitations).values({
      teamId: team.id,
      userId: invitation.userId,
      invitedBy: invitation.invitedBy,
      status: "pending",
      createdAt: new Date(DEMO_TEAM_EPOCH_MS + (30 + index) * DAY_MS),
    });
  }
  for (const teamSession of team.sessions) {
    const id = teamSessionId(team, teamSession.key);
    await db.insert(teamSessions).values({ id, teamId: team.id, date: teamSession.date, name: teamSession.name });
    for (const attendance of teamSession.attendance) {
      const account = accounts.get(attendance.userId);
      if (!account) throw new Error(`Unknown demo user ${attendance.userId}`);
      const spec = {
        id: sessionId(team, teamSession.key, attendance.userId),
        date: teamSession.date,
        categoryId: attendance.categoryId,
        type: attendance.type,
        reps: repsOf(attendance),
        teamSessionId: id,
      };
      await insertDemoSession(db, account, spec);
      // The session may exist from an earlier run whose team was deleted (its link was cleared).
      await db.update(sessions).set({ teamSessionId: id }).where(eq(sessions.id, spec.id));
    }
  }
}

/**
 * Seeds the extra demo accounts and the demo teams. Idempotent and respectful of what was changed
 * by hand: a team is created (with everything in it) only when its row is missing, so running it
 * again never brings back a removed member, undoes a role change or recreates a deleted session.
 * `pnpm db:reset` restores everything.
 */
export async function seedDemoTeams(db: Db, passwordHash: string): Promise<void> {
  for (const user of DEMO_TEAM_USERS) await insertDemoUser(db, user, passwordHash);

  const accounts = new Map([...DEMO_USERS, ...DEMO_TEAM_USERS].map((user) => [user.id, user]));
  for (const team of DEMO_TEAMS) {
    const [existing] = await db.select({ id: teams.id }).from(teams).where(eq(teams.id, team.id));
    if (!existing) await createDemoTeam(db, team, accounts);
  }
}

/** What each demo account is in the demo teams right now (the database, not the seed data). */
export interface DemoUserTeams {
  email: string;
  name: string;
  /** e.g. "Equipo Demo: leader", "Equipo Demo: invited". */
  teams: string[];
}

export async function listDemoTeamRoles(db: Db): Promise<DemoUserTeams[]> {
  const accounts = [...DEMO_USERS, ...DEMO_TEAM_USERS];
  const ids = accounts.map((user) => user.id);
  const teamIds = DEMO_TEAMS.map((team) => team.id);
  const members = await db
    .select({ userId: teamMembers.userId, team: teams.name, role: teamMembers.role })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(and(inArray(teamMembers.userId, ids), inArray(teamMembers.teamId, teamIds)))
    .orderBy(asc(teams.name));
  const invited = await db
    .select({ userId: teamInvitations.userId, team: teams.name })
    .from(teamInvitations)
    .innerJoin(teams, eq(teams.id, teamInvitations.teamId))
    .where(
      and(
        inArray(teamInvitations.userId, ids),
        inArray(teamInvitations.teamId, teamIds),
        eq(teamInvitations.status, "pending"),
      ),
    );
  const known = new Set((await db.select({ id: users.id }).from(users).where(inArray(users.id, ids))).map((u) => u.id));
  return accounts
    .filter((user) => known.has(user.id))
    .map((user) => ({
      email: user.email,
      name: user.name,
      teams: [
        ...members.filter((m) => m.userId === user.id).map((m) => `${m.team}: ${m.role}`),
        ...invited.filter((i) => i.userId === user.id).map((i) => `${i.team}: invited`),
      ],
    }));
}
