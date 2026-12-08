import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, isNull, ne, or, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Db } from "@/db/client";
import {
  categories,
  sessions,
  stationResults,
  teamInvitations,
  teamMembers,
  teamSessions,
  teams,
  users,
} from "@/db/schema";
import type { CreateTeamInput, CreateTeamSessionInput } from "@/data/teamSchema";
import { MAX_TEAM_MEMBERS } from "@/domain/limits";
import {
  canLinkSession,
  leaveOutcome,
  rankAttendees,
  reduceToGroupBests,
  type RankCandidate,
  type RankedEntry,
  type TeamRole,
  type TeamSex,
} from "@/domain/teams";
import type { CategoryId, SessionType, Sex } from "@/domain/types";
import { NotLeaderError, TeamConflictError, UnauthenticatedError, UserNotFoundError } from "@/server/teams/errors";
import { InvalidDataError, NotFoundError } from "./dbRepository";
import { deleteTeamStatements } from "./teamAccount";

export interface TeamSummary {
  id: string;
  name: string;
  categoryId: CategoryId | null;
  sex: TeamSex;
  role: TeamRole;
  memberCount: number;
}

export interface TeamMemberView {
  userId: string;
  name: string;
  role: TeamRole;
}

export interface TeamDetail {
  id: string;
  name: string;
  categoryId: CategoryId | null;
  sex: TeamSex;
  /** The caller's role. */
  role: TeamRole;
  members: TeamMemberView[];
  /** Pending invitations; only the leader sees them (empty for members). */
  invitations: TeamInvitationView[];
}

/** A pending invitation as the leader sees it. */
export interface TeamInvitationView {
  userId: string;
  name: string;
  email: string;
  /** Epoch milliseconds. */
  invitedAt: number;
}

/** A pending invitation as the invitee sees it, on their teams page. */
export interface MyInvitation {
  teamId: string;
  teamName: string;
  leaderName: string;
  /** Epoch milliseconds. */
  invitedAt: number;
}

export interface TeamSessionSummary {
  id: string;
  date: string;
  categoryId: CategoryId;
  name: string | null;
  attendeeCount: number;
  /** True when the caller linked a session to it. */
  attended: boolean;
}

export interface AttendeeResult {
  exerciseId: string;
  name: string;
  reps: number | null;
}

/** `former` marks an attendee who is no longer a member of the team (their record stays). */
export type Attendee = RankCandidate & { results: AttendeeResult[]; former: boolean };

export interface TeamSessionDetail {
  teamSession: { id: string; teamId: string; date: string; categoryId: CategoryId; name: string | null };
  ranked: (RankedEntry & { results: AttendeeResult[]; former: boolean })[];
  /** Attendees whose session is incomplete: listed, never ranked. */
  unranked: Attendee[];
  /** The caller's own sessions that could be linked (same date and category). */
  myCandidates: { id: string; type: SessionType; totalReps: number; complete: boolean; notes: string; linked: boolean }[];
}

export interface LinkableTeamSession {
  id: string;
  teamId: string;
  teamName: string;
  name: string | null;
}

/** Where one of my sessions was linked: shown read-only in my history, even after I left the team. */
export interface SessionTeamLink {
  sessionId: string;
  teamId: string;
  teamName: string;
  teamSessionId: string;
  teamSessionName: string | null;
  date: string;
  categoryId: CategoryId;
  /** False once the caller left or was removed: no access to the team page. */
  member: boolean;
}

export interface TeamRankingData {
  /** Best session per member, category and type; the screen filters and ranks them. */
  candidates: RankCandidate[];
}

/**
 * Teams (members, invitations, team sessions, linking and rankings), bound to one signed-in user.
 * Every method re-checks membership (reads) or leadership (management) in the database;
 * `userId` must come from the authenticated session, never from client input. A team the
 * caller does not belong to is reported as "not found", the same as one that does not exist.
 */
export class TeamsRepository {
  constructor(
    private readonly db: Db,
    private readonly userId: string | undefined,
    private readonly now: () => number = Date.now,
  ) {}

  // -- guards ---------------------------------------------------------------

  private actor(): string {
    if (!this.userId) throw new UnauthenticatedError();
    return this.userId;
  }

  private async membership(teamId: string): Promise<{ role: TeamRole }> {
    const userId = this.actor();
    const [row] = await this.db
      .select({ role: teamMembers.role })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));
    if (!row) throw new NotFoundError("Team");
    return row;
  }

  private async requireLeader(teamId: string): Promise<void> {
    if ((await this.membership(teamId)).role !== "leader") throw new NotLeaderError();
  }

  private async memberCount(teamId: string): Promise<number> {
    const [row] = await this.db.select({ n: count() }).from(teamMembers).where(eq(teamMembers.teamId, teamId));
    return row?.n ?? 0;
  }

  private async assertCategory(categoryId: string): Promise<void> {
    const [row] = await this.db.select({ id: categories.id }).from(categories).where(eq(categories.id, categoryId));
    if (!row) throw new InvalidDataError(`Unknown category ${categoryId}`);
  }

  // -- teams ----------------------------------------------------------------

  async listMyTeams(): Promise<TeamSummary[]> {
    const userId = this.actor();
    const rows = await this.db
      .select({
        id: teams.id,
        name: teams.name,
        categoryId: teams.categoryId,
        sex: teams.sex,
        role: teamMembers.role,
        memberCount: sql<number>`(select count(*) from team_members m where m.team_id = teams.id)`,
      })
      .from(teamMembers)
      .innerJoin(teams, eq(teams.id, teamMembers.teamId))
      .where(eq(teamMembers.userId, userId))
      .orderBy(asc(teams.name), asc(teams.id));
    return rows.map((r) => ({ ...r, categoryId: r.categoryId as CategoryId | null }));
  }

  /** Anyone signed in can create a team and becomes its leader. */
  async createTeam(input: CreateTeamInput): Promise<{ id: string }> {
    const userId = this.actor();
    if (input.categoryId) await this.assertCategory(input.categoryId);
    const id = randomUUID();
    await this.db.batch([
      this.db.insert(teams).values({ id, name: input.name, categoryId: input.categoryId ?? null, sex: input.sex }),
      this.db.insert(teamMembers).values({ teamId: id, userId, role: "leader" }),
    ]);
    return { id };
  }

  async getTeam(teamId: string): Promise<TeamDetail> {
    const { role } = await this.membership(teamId);
    const [team] = await this.db.select().from(teams).where(eq(teams.id, teamId));
    if (!team) throw new NotFoundError("Team");
    const members = await this.db
      .select({ userId: users.id, name: users.name, role: teamMembers.role })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(eq(teamMembers.teamId, teamId))
      // The leader first, then by join date.
      .orderBy(desc(sql`${teamMembers.role} = 'leader'`), asc(teamMembers.joinedAt), asc(users.name));
    return {
      id: team.id,
      name: team.name,
      categoryId: team.categoryId as CategoryId | null,
      sex: team.sex,
      role,
      members,
      invitations: role === "leader" ? await this.pendingInvitations(teamId) : [],
    };
  }

  /** The leader leaves only after handing over leadership, unless they are alone (then the team is deleted). */
  async leaveTeam(teamId: string): Promise<{ deleted: boolean }> {
    const userId = this.actor();
    const { role } = await this.membership(teamId);
    const outcome = leaveOutcome(role, await this.memberCount(teamId));
    if (outcome === "transfer_first") throw new TeamConflictError("Transfer the leadership before leaving");
    if (outcome === "delete_team") {
      await this.runBatch(deleteTeamStatements(this.db, teamId));
      return { deleted: true };
    }
    // Their sessions keep their links: past team sessions stay as a historical record.
    await this.db.delete(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));
    return { deleted: false };
  }

  async removeMember(teamId: string, memberId: string): Promise<void> {
    const userId = this.actor();
    await this.requireLeader(teamId);
    if (memberId === userId) throw new TeamConflictError("The leader cannot remove themselves");
    const [target] = await this.db
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, memberId)));
    if (!target) throw new NotFoundError("Member");
    // Their sessions keep their links (the record of past team sessions stays); they stop seeing
    // the team at once because every read checks membership.
    await this.db.delete(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, memberId)));
  }

  async transferLeadership(teamId: string, newLeaderId: string): Promise<void> {
    const userId = this.actor();
    await this.requireLeader(teamId);
    if (newLeaderId === userId) throw new TeamConflictError("You are already the leader");
    const [target] = await this.db
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, newLeaderId)));
    if (!target) throw new NotFoundError("Member");
    await this.runBatch([
      this.db
        .update(teamMembers)
        .set({ role: "leader" })
        .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, newLeaderId))),
      this.db
        .update(teamMembers)
        .set({ role: "member" })
        .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId))),
    ]);
  }

  // -- invitations ----------------------------------------------------------

  private async pendingInvitations(teamId: string): Promise<TeamInvitationView[]> {
    const rows = await this.db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        invitedAt: teamInvitations.createdAt,
      })
      .from(teamInvitations)
      .innerJoin(users, eq(users.id, teamInvitations.userId))
      .where(and(eq(teamInvitations.teamId, teamId), eq(teamInvitations.status, "pending")))
      .orderBy(desc(teamInvitations.createdAt), asc(users.name), asc(users.id));
    return rows.map((r) => ({ ...r, invitedAt: r.invitedAt.getTime() }));
  }

  /**
   * The leader invites an existing account by its exact email. Idempotent while an invitation is
   * pending; someone who is already a member cannot be invited. Inviting again after a decline, a
   * cancellation or a departure reopens the invitation as pending.
   */
  async inviteMember(teamId: string, email: string): Promise<void> {
    const userId = this.actor();
    await this.requireLeader(teamId);
    const [target] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.trim().toLowerCase()));
    if (!target) throw new UserNotFoundError();
    const [member] = await this.db
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, target.id)));
    if (member) throw new TeamConflictError("That person is already in the team", "already_member");
    const [existing] = await this.db
      .select({ status: teamInvitations.status })
      .from(teamInvitations)
      .where(and(eq(teamInvitations.teamId, teamId), eq(teamInvitations.userId, target.id)));
    if (existing?.status === "pending") return;
    if ((await this.memberCount(teamId)) >= MAX_TEAM_MEMBERS) throw new TeamConflictError("The team is full", "team_full");
    await this.db
      .insert(teamInvitations)
      .values({ teamId, userId: target.id, invitedBy: userId, createdAt: new Date(this.now()) })
      .onConflictDoUpdate({
        target: [teamInvitations.teamId, teamInvitations.userId],
        set: { status: "pending", invitedBy: userId, createdAt: new Date(this.now()), respondedAt: null },
      });
  }

  /** The leader withdraws a pending invitation. */
  async cancelInvitation(teamId: string, invitedUserId: string): Promise<void> {
    await this.requireLeader(teamId);
    await this.closeInvitation(teamId, invitedUserId, "cancelled");
  }

  /** The invitee says no. */
  async declineInvitation(teamId: string): Promise<void> {
    await this.closeInvitation(teamId, this.actor(), "declined");
  }

  private async closeInvitation(teamId: string, invitedUserId: string, status: "declined" | "cancelled"): Promise<void> {
    const closed = await this.db
      .update(teamInvitations)
      .set({ status, respondedAt: new Date(this.now()) })
      .where(
        and(
          eq(teamInvitations.teamId, teamId),
          eq(teamInvitations.userId, invitedUserId),
          eq(teamInvitations.status, "pending"),
        ),
      )
      .returning({ teamId: teamInvitations.teamId });
    if (closed.length === 0) throw new NotFoundError("Invitation");
  }

  /** The invitee accepts a pending invitation and joins as a member. */
  async acceptInvitation(teamId: string): Promise<{ teamId: string }> {
    const userId = this.actor();
    const [invitation] = await this.db
      .select({ status: teamInvitations.status })
      .from(teamInvitations)
      .where(and(eq(teamInvitations.teamId, teamId), eq(teamInvitations.userId, userId)));
    if (invitation?.status !== "pending") throw new NotFoundError("Invitation");
    const [existing] = await this.db
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));
    if (!existing && (await this.memberCount(teamId)) >= MAX_TEAM_MEMBERS) {
      throw new TeamConflictError("The team is full", "team_full");
    }
    await this.runBatch([
      this.db.insert(teamMembers).values({ teamId, userId, role: "member" }).onConflictDoNothing(),
      this.db
        .update(teamInvitations)
        .set({ status: "accepted", respondedAt: new Date(this.now()) })
        .where(
          and(
            eq(teamInvitations.teamId, teamId),
            eq(teamInvitations.userId, userId),
            eq(teamInvitations.status, "pending"),
          ),
        ),
    ]);
    return { teamId };
  }

  /** My pending invitations, newest first, for the top of the teams page. */
  async listMyInvitations(): Promise<MyInvitation[]> {
    const userId = this.actor();
    const rows = await this.db
      .select({
        teamId: teams.id,
        teamName: teams.name,
        leaderName: sql<string>`coalesce((select u.name from team_members m join users u on u.id = m.user_id where m.team_id = teams.id and m.role = 'leader' limit 1), '')`,
        invitedAt: teamInvitations.createdAt,
      })
      .from(teamInvitations)
      .innerJoin(teams, eq(teams.id, teamInvitations.teamId))
      .where(and(eq(teamInvitations.userId, userId), eq(teamInvitations.status, "pending")))
      .orderBy(desc(teamInvitations.createdAt), asc(teams.name), asc(teams.id));
    return rows.map((r) => ({ ...r, invitedAt: r.invitedAt.getTime() }));
  }

  /** How many invitations wait for me; one cheap query for the navigation badge. */
  async countMyInvitations(): Promise<number> {
    const userId = this.actor();
    const [row] = await this.db
      .select({ n: count() })
      .from(teamInvitations)
      .where(and(eq(teamInvitations.userId, userId), eq(teamInvitations.status, "pending")));
    return row?.n ?? 0;
  }

  // -- team sessions --------------------------------------------------------

  async createTeamSession(input: CreateTeamSessionInput): Promise<{ id: string }> {
    await this.requireLeader(input.teamId);
    await this.assertCategory(input.categoryId);
    const id = randomUUID();
    await this.db
      .insert(teamSessions)
      .values({ id, teamId: input.teamId, date: input.date, categoryId: input.categoryId, name: input.name ?? null });
    return { id };
  }

  async deleteTeamSession(teamId: string, teamSessionId: string): Promise<void> {
    await this.requireLeader(teamId);
    const [row] = await this.db
      .select({ id: teamSessions.id })
      .from(teamSessions)
      .where(and(eq(teamSessions.id, teamSessionId), eq(teamSessions.teamId, teamId)));
    if (!row) throw new NotFoundError("Team session");
    await this.runBatch([
      this.db.update(sessions).set({ teamSessionId: null }).where(eq(sessions.teamSessionId, teamSessionId)),
      this.db.delete(teamSessions).where(eq(teamSessions.id, teamSessionId)),
    ]);
  }

  async listTeamSessions(teamId: string): Promise<TeamSessionSummary[]> {
    const userId = this.actor();
    await this.membership(teamId);
    const rows = await this.db
      .select({
        id: teamSessions.id,
        date: teamSessions.date,
        categoryId: teamSessions.categoryId,
        name: teamSessions.name,
        attendeeCount: sql<number>`(select count(*) from sessions s where s.team_session_id = team_sessions.id)`,
        attended: sql<number>`(select count(*) from sessions s where s.team_session_id = team_sessions.id and s.user_id = ${userId})`,
      })
      .from(teamSessions)
      .where(eq(teamSessions.teamId, teamId))
      .orderBy(desc(teamSessions.date), desc(teamSessions.createdAt), asc(teamSessions.id));
    return rows.map((r) => ({
      ...r,
      categoryId: r.categoryId as CategoryId,
      attended: r.attended > 0,
    }));
  }

  /**
 * Historical attendance: everyone who linked a session, former members included (flagged), with reps
 * per station and the ranking of the day. Only current members may read it.
 */
  async getTeamSession(teamId: string, teamSessionId: string): Promise<TeamSessionDetail> {
    const userId = this.actor();
    await this.membership(teamId);
    const [ts] = await this.db
      .select()
      .from(teamSessions)
      .where(and(eq(teamSessions.id, teamSessionId), eq(teamSessions.teamId, teamId)));
    if (!ts) throw new NotFoundError("Team session");

    const rows = await this.db
      .select({
        userId: users.id,
        name: users.name,
        sex: users.sex,
        sessionId: sessions.id,
        date: sessions.date,
        categoryId: sessions.categoryId,
        type: sessions.type,
        totalReps: sessions.totalReps,
        complete: sessions.complete,
        tiebreakExerciseId: categories.tiebreakExerciseId,
        memberUserId: teamMembers.userId,
      })
      .from(sessions)
      // Left join: a member who left keeps their link, so they stay in the record as a former member.
      .leftJoin(teamMembers, and(eq(teamMembers.userId, sessions.userId), eq(teamMembers.teamId, teamId)))
      .innerJoin(users, eq(users.id, sessions.userId))
      .innerJoin(categories, eq(categories.id, sessions.categoryId))
      .where(eq(sessions.teamSessionId, teamSessionId));

    const resultsBySession = new Map<string, AttendeeResult[]>();
    for (const row of rows) {
      const results = await this.db
        .select({ exerciseId: stationResults.exerciseId, name: stationResults.exerciseName, reps: stationResults.reps })
        .from(stationResults)
        .where(eq(stationResults.sessionId, row.sessionId))
        .orderBy(asc(stationResults.position));
      resultsBySession.set(row.sessionId, results);
    }
    const attendees: Attendee[] = rows.map((row) => {
      const results = resultsBySession.get(row.sessionId) ?? [];
      return {
        userId: row.userId,
        name: row.name,
        sex: row.sex as Sex | null,
        sessionId: row.sessionId,
        date: row.date,
        categoryId: row.categoryId as CategoryId,
        type: row.type,
        totalReps: row.totalReps,
        complete: row.complete,
        tiebreakReps: results.find((r) => r.exerciseId === row.tiebreakExerciseId)?.reps ?? 0,
        results,
        former: row.memberUserId === null,
      };
    });
    const bySession = new Map(attendees.map((a) => [a.sessionId, a]));
    const { ranked, unranked } = rankAttendees(attendees);

    const mine = await this.db
      .select({
        id: sessions.id,
        type: sessions.type,
        totalReps: sessions.totalReps,
        complete: sessions.complete,
        notes: sessions.notes,
        teamSessionId: sessions.teamSessionId,
      })
      .from(sessions)
      .where(
        and(
          eq(sessions.userId, userId),
          eq(sessions.date, ts.date),
          eq(sessions.categoryId, ts.categoryId),
          or(isNull(sessions.teamSessionId), eq(sessions.teamSessionId, teamSessionId)),
        ),
      )
      .orderBy(desc(sessions.createdAt), asc(sessions.id));

    return {
      teamSession: { id: ts.id, teamId: ts.teamId, date: ts.date, categoryId: ts.categoryId as CategoryId, name: ts.name },
      ranked: ranked.map((entry) => {
        const attendee = bySession.get(entry.sessionId);
        return { ...entry, results: attendee?.results ?? [], former: attendee?.former ?? false };
      }),
      unranked: unranked.map((entry) => bySession.get(entry.sessionId) as Attendee),
      myCandidates: mine.map(({ teamSessionId: linkedTo, ...rest }) => ({ ...rest, linked: linkedTo === teamSessionId })),
    };
  }

  // -- linking --------------------------------------------------------------

  /**
   * Links one of the caller's own sessions to a team session of a team they belong to, on the
   * same date and category. A member has one session per team session: linking another replaces it.
   */
  async linkSession(sessionId: string, teamSessionId: string): Promise<void> {
    const userId = this.actor();
    const [session] = await this.db
      .select({ id: sessions.id, date: sessions.date, categoryId: sessions.categoryId })
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
    // Same answer for "missing" and "someone else's".
    if (!session) throw new NotFoundError("Session");
    const [ts] = await this.db.select().from(teamSessions).where(eq(teamSessions.id, teamSessionId));
    if (!ts) throw new NotFoundError("Team session");
    await this.membership(ts.teamId);
    if (!canLinkSession({ date: session.date, categoryId: session.categoryId as CategoryId }, {
      date: ts.date,
      categoryId: ts.categoryId as CategoryId,
    })) {
      throw new TeamConflictError("The session must match the team session date and category");
    }
    await this.runBatch([
      this.db
        .update(sessions)
        .set({ teamSessionId: null })
        .where(and(eq(sessions.userId, userId), eq(sessions.teamSessionId, teamSessionId), ne(sessions.id, sessionId))),
      this.db
        .update(sessions)
        .set({ teamSessionId })
        .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId))),
    ]);
  }

  /**
   * The owner of a session can unlink it only while still a member of that team. After leaving (or
   * being removed) the link is a historical record and stays; an unlinked session is a no-op.
   */
  async unlinkSession(sessionId: string): Promise<void> {
    const userId = this.actor();
    const [row] = await this.db
      .select({ id: sessions.id, teamId: teamSessions.teamId })
      .from(sessions)
      .leftJoin(teamSessions, eq(teamSessions.id, sessions.teamSessionId))
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
    if (!row) throw new NotFoundError("Session");
    if (!row.teamId) return;
    const [member] = await this.db
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, row.teamId), eq(teamMembers.userId, userId)));
    if (!member) throw new TeamConflictError("Only a current member can unlink a session from the team");
    await this.db
      .update(sessions)
      .set({ teamSessionId: null })
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
  }

  /**
   * The caller's own linked sessions with the team and team session they belong to, for the personal
   * history label. Read-only; `member` tells whether the caller can still open the team (the label
   * is a link only then).
   */
  async listMySessionTeamLinks(): Promise<SessionTeamLink[]> {
    const userId = this.actor();
    const rows = await this.db
      .select({
        sessionId: sessions.id,
        teamId: teams.id,
        teamName: teams.name,
        teamSessionId: teamSessions.id,
        teamSessionName: teamSessions.name,
        date: teamSessions.date,
        categoryId: teamSessions.categoryId,
        memberUserId: teamMembers.userId,
      })
      .from(sessions)
      .innerJoin(teamSessions, eq(teamSessions.id, sessions.teamSessionId))
      .innerJoin(teams, eq(teams.id, teamSessions.teamId))
      .leftJoin(teamMembers, and(eq(teamMembers.teamId, teams.id), eq(teamMembers.userId, userId)))
      .where(eq(sessions.userId, userId));
    return rows.map(({ memberUserId, categoryId, ...row }) => ({
      ...row,
      categoryId: categoryId as CategoryId,
      member: memberUserId !== null,
    }));
  }

  /** Team sessions of the caller's teams that a session on this date and category could join. */
  async listLinkableTeamSessions(date: string, categoryId: CategoryId): Promise<LinkableTeamSession[]> {
    const userId = this.actor();
    return this.db
      .select({ id: teamSessions.id, teamId: teams.id, teamName: teams.name, name: teamSessions.name })
      .from(teamSessions)
      .innerJoin(teamMembers, and(eq(teamMembers.teamId, teamSessions.teamId), eq(teamMembers.userId, userId)))
      .innerJoin(teams, eq(teams.id, teamSessions.teamId))
      .where(and(eq(teamSessions.date, date), eq(teamSessions.categoryId, categoryId)))
      .orderBy(asc(teams.name), asc(teamSessions.id));
  }

  // -- ranking --------------------------------------------------------------

  /**
   * Candidates for the overall ranking: the complete sessions of current members that are linked to
   * one of THIS team's team sessions, reduced to the best one per category and type (see
   * `reduceToGroupBests`). Unlinked personal sessions never count, so a member without a linked
   * session does not appear; the type filter separates competitions from training. The tie-break
   * reps come from the category's current tie-break exercise.
   */
  async getRankingCandidates(teamId: string): Promise<TeamRankingData> {
    await this.membership(teamId);
    const rows = await this.db
      .select({
        userId: users.id,
        name: users.name,
        sex: users.sex,
        sessionId: sessions.id,
        date: sessions.date,
        categoryId: sessions.categoryId,
        type: sessions.type,
        totalReps: sessions.totalReps,
        complete: sessions.complete,
        tiebreakReps: stationResults.reps,
      })
      .from(sessions)
      .innerJoin(teamSessions, and(eq(teamSessions.id, sessions.teamSessionId), eq(teamSessions.teamId, teamId)))
      .innerJoin(teamMembers, and(eq(teamMembers.userId, sessions.userId), eq(teamMembers.teamId, teamId)))
      .innerJoin(users, eq(users.id, sessions.userId))
      .innerJoin(categories, eq(categories.id, sessions.categoryId))
      .leftJoin(
        stationResults,
        and(eq(stationResults.sessionId, sessions.id), eq(stationResults.exerciseId, categories.tiebreakExerciseId)),
      )
      .where(eq(sessions.complete, true));
    return {
      candidates: reduceToGroupBests(
        rows.map((r) => ({
          ...r,
          sex: r.sex as Sex | null,
          categoryId: r.categoryId as CategoryId,
          tiebreakReps: r.tiebreakReps ?? 0,
        })),
      ),
    };
  }

  // -- helpers --------------------------------------------------------------

  private async runBatch(statements: BatchItem<"sqlite">[]): Promise<void> {
    if (statements.length === 0) return;
    await this.db.batch(statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
  }
}
