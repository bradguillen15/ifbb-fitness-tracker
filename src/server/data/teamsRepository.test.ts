import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { MAX_TEAM_MEMBERS } from "@/domain/limits";
import { canManageTeam, canRemoveMember, canSetRole, canTransferLeadership, rankAttendees, TEAM_ROLES } from "@/domain/teams";
import { sessions, teamInvitations, teamMembers, teamSessions, teams, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import {
  ForbiddenError,
  TeamConflictError,
  UnauthenticatedError,
  UserNotFoundError,
} from "@/server/teams/errors";
import { inviteMemberLimited } from "@/server/teams/inviteLimit";
import { INVITE_SEND_LEADER_RULE } from "@/server/security/rules";
import { DbRateLimiter } from "@/server/security/rateLimit";
import type { CategoryId } from "@/domain/types";
import { makeSession, repsFor } from "@/test/fixtures";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { DbRepository, InvalidDataError, NotFoundError } from "./dbRepository";
import { TeamsRepository } from "./teamsRepository";

const LEADER = "demo-atleta";
const MEMBER = "demo-atleta2";
const OUTSIDER = "demo-admin";
const THIRD = "test-third";
const FOURTH = "test-fourth";
const DAY = "2026-12-01";
const EMAIL = {
  [LEADER]: "atleta@demo.local",
  [MEMBER]: "atleta2@demo.local",
  [OUTSIDER]: "admin@demo.local",
  [THIRD]: "third@test.local",
  [FOURTH]: "fourth@test.local",
} as const;

describe("TeamsRepository", () => {
  let temp: TempDb;
  let clock = 1_800_000_000_000;
  const now = () => clock;
  const repo = (userId: string | undefined) => new TeamsRepository(temp.db, userId, now);

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
    await temp.db.insert(users).values([
      { id: THIRD, name: "Tercero", email: "third@test.local", sex: "male", mainCategory: "bronce" },
      { id: FOURTH, name: "Cuarta", email: "fourth@test.local", sex: "female", mainCategory: "plata" },
    ]);
  });
  afterAll(() => temp.cleanup());

  /** A team led by LEADER, with MEMBER joined through an invite. */
  async function teamWithMember(name = "Equipo") {
    const { id } = await repo(LEADER).createTeam({ name });
    await join(id, MEMBER);
    return id;
  }

  /** The leader invites `userId` by email and they accept. */
  async function join(teamId: string, userId: keyof typeof EMAIL, leader: string = LEADER) {
    await repo(leader).inviteMember(teamId, EMAIL[userId]);
    await repo(userId).acceptInvitation(teamId);
  }

  async function saveSession(userId: string, id: string, date: string, category: CategoryId, total = 66) {
    await new DbRepository(temp.db, userId).upsertSession(makeSession(id, date, category, repsFor(total)));
  }

  async function teamSession(teamId: string, date = DAY) {
    return (await repo(LEADER).createTeamSession({ teamId, date })).id;
  }

  describe("teams and membership", () => {
    it("creates a team with the creator as leader and lists it only for its members", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Alpha" });
      const detail = await repo(LEADER).getTeam(id);
      expect(detail).toMatchObject({ name: "Alpha", role: "leader" });
      expect(detail.members.map((m) => [m.userId, m.role])).toEqual([[LEADER, "leader"]]);
      expect((await repo(LEADER).listMyTeams()).some((t) => t.id === id)).toBe(true);
      expect((await repo(OUTSIDER).listMyTeams()).some((t) => t.id === id)).toBe(false);
    });

    it("rejects a guest", async () => {
      await expect(repo(undefined).createTeam({ name: "X" })).rejects.toBeInstanceOf(UnauthenticatedError);
      await expect(repo(undefined).listMyTeams()).rejects.toBeInstanceOf(UnauthenticatedError);
    });

    it("hides the team from non-members on every read, as if it did not exist", async () => {
      const id = await teamWithMember("Privado");
      const tsId = await teamSession(id);
      const outsider = repo(OUTSIDER);
      await expect(outsider.getTeam(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.listTeamSessions(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.getTeamSession(id, tsId)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.getRankingCandidates(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.inviteMember(id, EMAIL[MEMBER])).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.removeMember(id, MEMBER)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.leaveTeam(id)).rejects.toBeInstanceOf(NotFoundError);
    });

    it("hides pending invitations from members and gives every management action to the leader only", async () => {
      const id = await teamWithMember("Gestion");
      await repo(LEADER).inviteMember(id, EMAIL[THIRD]);
      const member = repo(MEMBER);
      expect((await member.getTeam(id)).invitations).toEqual([]);
      expect((await repo(LEADER).getTeam(id)).invitations.map((i) => i.userId)).toEqual([THIRD]);
      await expect(member.inviteMember(id, EMAIL[THIRD])).rejects.toBeInstanceOf(ForbiddenError);
      await expect(member.cancelInvitation(id, THIRD)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(member.removeMember(id, LEADER)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(member.transferLeadership(id, MEMBER)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(member.createTeamSession({ teamId: id, date: DAY })).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    });

    it("removes a member, who then loses access immediately", async () => {
      const id = await teamWithMember("Remove");
      await repo(LEADER).removeMember(id, MEMBER);
      await expect(repo(MEMBER).getTeam(id)).rejects.toBeInstanceOf(NotFoundError);
      expect((await repo(LEADER).getTeam(id)).members).toHaveLength(1);
      await expect(repo(LEADER).removeMember(id, MEMBER)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(LEADER).removeMember(id, LEADER)).rejects.toBeInstanceOf(TeamConflictError);
    });

    it("transfers leadership to a member of the team only", async () => {
      const id = await teamWithMember("Transfer");
      await expect(repo(LEADER).transferLeadership(id, OUTSIDER)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(LEADER).transferLeadership(id, LEADER)).rejects.toBeInstanceOf(TeamConflictError);
      await repo(LEADER).transferLeadership(id, MEMBER);
      const detail = await repo(MEMBER).getTeam(id);
      expect(detail.role).toBe("leader");
      expect(detail.members.find((m) => m.userId === LEADER)?.role).toBe("member");
      await expect(repo(LEADER).inviteMember(id, EMAIL[THIRD])).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("lets members leave, makes the leader transfer first, and deletes the team when the leader is alone", async () => {
      const id = await teamWithMember("Leave");
      await expect(repo(LEADER).leaveTeam(id)).rejects.toBeInstanceOf(TeamConflictError);
      expect(await repo(MEMBER).leaveTeam(id)).toEqual({ deleted: false });
      await expect(repo(MEMBER).getTeam(id)).rejects.toBeInstanceOf(NotFoundError);
      expect(await repo(LEADER).leaveTeam(id)).toEqual({ deleted: true });
      expect(await temp.db.select().from(teams).where(eq(teams.id, id))).toHaveLength(0);
    });
  });

  describe("roles", () => {
    /** LEADER leads; MEMBER is appointed sub-leader; THIRD and FOURTH are plain members (joined in that order). */
    async function teamWithRoles(name: string) {
      const id = await teamWithMember(name);
      await join(id, THIRD);
      await join(id, FOURTH);
      await joinedInOrder(id, [LEADER, MEMBER, THIRD, FOURTH]);
      await repo(LEADER).setMemberRole(id, MEMBER, "subleader");
      return id;
    }
    const roleOf = async (teamId: string, userId: string) =>
      (
        await temp.db
          .select({ role: teamMembers.role })
          .from(teamMembers)
          .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
      )[0]?.role;
    /** Join dates have a one-second resolution: pin them so the order of the members list is not a coin toss. */
    const joinedInOrder = async (teamId: string, userIds: string[]) => {
      for (const [index, userId] of userIds.entries()) {
        await temp.db
          .update(teamMembers)
          .set({ joinedAt: new Date(1_700_000_000_000 + index * 60_000) })
          .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));
      }
    };
    const leaders = async (teamId: string) =>
      (await temp.db.select().from(teamMembers).where(eq(teamMembers.teamId, teamId))).filter((m) => m.role === "leader");

    it("lets the leader appoint and dismiss a sub-leader, who stays in the team, and lists leader, sub-leaders, members", async () => {
      const id = await teamWithMember("Appoint");
      await join(id, THIRD);
      await join(id, FOURTH);
      await joinedInOrder(id, [LEADER, MEMBER, THIRD, FOURTH]);
      // Appointing the last to join puts them before the members who joined earlier.
      await repo(LEADER).setMemberRole(id, FOURTH, "subleader");
      let detail = await repo(THIRD).getTeam(id);
      expect(detail.members.map((m) => [m.userId, m.role])).toEqual([
        [LEADER, "leader"],
        [FOURTH, "subleader"],
        [MEMBER, "member"],
        [THIRD, "member"],
      ]);
      expect((await repo(FOURTH).listMyTeams()).find((team) => team.id === id)?.role).toBe("subleader");
      // Twice is harmless.
      await repo(LEADER).setMemberRole(id, FOURTH, "subleader");

      await repo(LEADER).setMemberRole(id, FOURTH, "member");
      detail = await repo(THIRD).getTeam(id);
      expect(detail.members.map((m) => [m.userId, m.role])).toEqual([
        [LEADER, "leader"],
        [MEMBER, "member"],
        [THIRD, "member"],
        [FOURTH, "member"],
      ]);
      await repo(LEADER).setMemberRole(id, FOURTH, "member");
      expect(await leaders(id)).toHaveLength(1);
    });

    it("refuses role changes to anyone but the leader, on the leader, on oneself and on strangers", async () => {
      const id = await teamWithRoles("RoleRules");
      const sub = repo(MEMBER);
      await expect(sub.setMemberRole(id, THIRD, "subleader")).rejects.toBeInstanceOf(ForbiddenError);
      await expect(repo(THIRD).setMemberRole(id, FOURTH, "subleader")).rejects.toBeInstanceOf(ForbiddenError);
      await expect(sub.setMemberRole(id, MEMBER, "member")).rejects.toBeInstanceOf(ForbiddenError);
      await expect(repo(LEADER).setMemberRole(id, LEADER, "member")).rejects.toBeInstanceOf(TeamConflictError);
      await expect(repo(LEADER).setMemberRole(id, OUTSIDER, "subleader")).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(OUTSIDER).setMemberRole(id, THIRD, "subleader")).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(undefined).setMemberRole(id, THIRD, "subleader")).rejects.toBeInstanceOf(UnauthenticatedError);
      // "leader" is not a role anyone can be given: the repository refuses it even without the schema.
      await expect(repo(LEADER).setMemberRole(id, THIRD, "leader" as never)).rejects.toBeInstanceOf(InvalidDataError);
      expect(await roleOf(id, THIRD)).toBe("member");
      expect(await leaders(id)).toHaveLength(1);
    });

    it("gives a sub-leader the day-to-day management: invite, cancel, team sessions, removing plain members", async () => {
      const id = await teamWithRoles("SubPowers");
      const sub = repo(MEMBER);
      await temp.db.insert(users).values({ id: "sub-guest", name: "Invitada", email: "sub-guest@test.local" });

      await sub.inviteMember(id, "sub-guest@test.local");
      // The invitee sees who actually invited, and the leader sees the pending invitation too.
      const mine = (await repo("sub-guest").listMyInvitations()).find((i) => i.teamId === id);
      expect(mine?.inviterName).toBe("Atleta Dos");
      expect((await sub.getTeam(id)).invitations.map((i) => i.userId)).toEqual(["sub-guest"]);
      expect((await repo(LEADER).getTeam(id)).invitations.map((i) => i.userId)).toEqual(["sub-guest"]);
      await sub.cancelInvitation(id, "sub-guest");
      expect((await sub.getTeam(id)).invitations).toEqual([]);

      const tsId = (await sub.createTeamSession({ teamId: id, date: DAY })).id;
      await sub.deleteTeamSession(id, tsId);

      await sub.removeMember(id, THIRD);
      await expect(repo(THIRD).getTeam(id)).rejects.toBeInstanceOf(NotFoundError);
      // Still a sub-leader, and the leader is untouched.
      expect(await roleOf(id, MEMBER)).toBe("subleader");
      expect(await roleOf(id, LEADER)).toBe("leader");
    });

    it("keeps leader-only actions away from sub-leaders and plain members, and plain members out of management", async () => {
      const id = await teamWithRoles("SubLimits");
      const other = (await repo(LEADER).createTeam({ name: "Other sub" })).id;
      await join(other, MEMBER);
      await repo(LEADER).setMemberRole(other, MEMBER, "subleader");
      await join(other, THIRD);
      await repo(LEADER).setMemberRole(other, THIRD, "subleader");

      const sub = repo(MEMBER);
      await expect(sub.removeMember(id, LEADER)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(repo(MEMBER).removeMember(other, THIRD)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(sub.removeMember(id, MEMBER)).rejects.toBeInstanceOf(TeamConflictError);
      await expect(sub.transferLeadership(id, THIRD)).rejects.toBeInstanceOf(ForbiddenError);

      const plain = repo(THIRD);
      for (const attempt of [
        () => plain.inviteMember(id, EMAIL[OUTSIDER]),
        () => plain.cancelInvitation(id, OUTSIDER),
        () => plain.createTeamSession({ teamId: id, date: DAY }),
        () => plain.deleteTeamSession(id, "nope"),
        () => plain.removeMember(id, FOURTH),
        () => plain.setMemberRole(id, FOURTH, "subleader"),
        () => plain.transferLeadership(id, FOURTH),
      ]) {
        await expect(attempt()).rejects.toBeInstanceOf(ForbiddenError);
      }
      expect(await roleOf(id, LEADER)).toBe("leader");
    });

    it("hands the leadership to a sub-leader or a member, and the former leader becomes a plain member", async () => {
      const id = await teamWithRoles("HandOver");
      await repo(LEADER).transferLeadership(id, MEMBER);
      let detail = await repo(MEMBER).getTeam(id);
      expect(detail.role).toBe("leader");
      expect(detail.members.map((m) => [m.userId, m.role])).toEqual([
        [MEMBER, "leader"],
        [LEADER, "member"],
        [THIRD, "member"],
        [FOURTH, "member"],
      ]);
      expect(await leaders(id)).toHaveLength(1);
      // The former leader lost every power at once.
      await expect(repo(LEADER).transferLeadership(id, THIRD)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(repo(LEADER).inviteMember(id, EMAIL[OUTSIDER])).rejects.toBeInstanceOf(ForbiddenError);

      await repo(MEMBER).transferLeadership(id, THIRD);
      detail = await repo(THIRD).getTeam(id);
      expect(detail.members.find((m) => m.role === "leader")?.userId).toBe(THIRD);
      expect(await leaders(id)).toHaveLength(1);
    });

    it("always leaves exactly one leader when role changes race", async () => {
      const id = await teamWithRoles("Race");
      const outcomes = await Promise.allSettled([
        repo(LEADER).transferLeadership(id, THIRD),
        repo(LEADER).transferLeadership(id, FOURTH),
        repo(LEADER).setMemberRole(id, THIRD, "subleader"),
        repo(LEADER).setMemberRole(id, FOURTH, "subleader"),
        repo(MEMBER).removeMember(id, LEADER),
      ]);
      expect(await leaders(id)).toHaveLength(1);
      // The two competing hand-overs cannot both win.
      expect(outcomes.slice(0, 2).filter((o) => o.status === "fulfilled")).toHaveLength(1);
      expect(outcomes[4].status).toBe("rejected");
    });

    it("lets a sub-leader leave freely", async () => {
      const id = await teamWithRoles("SubLeaves");
      expect(await repo(MEMBER).leaveTeam(id)).toEqual({ deleted: false });
      await expect(repo(MEMBER).getTeam(id)).rejects.toBeInstanceOf(NotFoundError);
      expect(await roleOf(id, LEADER)).toBe("leader");
    });

    it("hands a team whose leader deletes their account to the longest-standing sub-leader, before any member", async () => {
      await temp.db.insert(users).values({ id: "heir-boss", name: "Jefe", email: "heir-boss@test.local" });
      const { id } = await repo("heir-boss").createTeam({ name: "Heir boss" });
      for (const userId of [THIRD, FOURTH, MEMBER] as const) await join(id, userId, "heir-boss");
      // THIRD is the oldest member but a plain one; FOURTH is the older sub-leader.
      await joinedInOrder(id, ["heir-boss", THIRD, FOURTH, MEMBER]);
      await repo("heir-boss").setMemberRole(id, MEMBER, "subleader");
      await repo("heir-boss").setMemberRole(id, FOURTH, "subleader");

      await new DbRepository(temp.db, "heir-boss").deleteAccount();
      expect(await roleOf(id, FOURTH)).toBe("leader");
      expect(await roleOf(id, MEMBER)).toBe("subleader");
      expect(await roleOf(id, THIRD)).toBe("member");
      expect(await leaders(id)).toHaveLength(1);
    });

    it("exposes the permission rules as pure functions of the role", () => {
      expect(TEAM_ROLES).toEqual(["leader", "subleader", "member"]);
      expect(TEAM_ROLES.map(canManageTeam)).toEqual([true, true, false]);
      expect(canRemoveMember("leader", "subleader") && canRemoveMember("subleader", "member")).toBe(true);
      expect(canSetRole("leader", "member", "subleader") && canTransferLeadership("leader", "subleader")).toBe(true);
    });
  });

  describe("emails never leave the team", () => {
    it("serializes no email in any team payload, for the leader, a sub-leader and a member", async () => {
      const id = await teamWithMember("Privacy");
      await join(id, THIRD);
      await repo(LEADER).setMemberRole(id, MEMBER, "subleader");
      await repo(MEMBER).inviteMember(id, EMAIL[FOURTH]);
      const tsId = (await repo(LEADER).createTeamSession({ teamId: id, date: "2026-12-14", name: "Privacidad" })).id;
      await saveSession(THIRD, "priv-t", "2026-12-14", "bronce", 90);
      await repo(THIRD).linkSession("priv-t", tsId);

      const everything = async (userId: string) => ({
        team: await repo(userId).getTeam(id),
        teams: await repo(userId).listMyTeams(),
        session: await repo(userId).getTeamSession(id, tsId),
        sessions: await repo(userId).listTeamSessions(id),
        ranking: await repo(userId).getRankingCandidates(id),
        links: await repo(userId).listMySessionTeamLinks(),
        mine: await repo(userId).listMyInvitations(),
      });
      for (const userId of [LEADER, MEMBER, THIRD]) {
        const payload = await everything(userId);
        const text = JSON.stringify(payload);
        expect(text, `payload of ${userId}`).not.toContain("@");
        expect(text).not.toMatch(/test\.local|demo\.local/);
        // The payloads are not trivially empty.
        expect(payload.team.members).toHaveLength(3);
        expect(payload.session.attendees).toHaveLength(1);
      }
      // The pending invitation shows name and date to leader and sub-leader, nothing else about the account.
      expect((await repo(LEADER).getTeam(id)).invitations).toEqual([
        { userId: FOURTH, name: "Cuarta", invitedAt: clock },
      ]);
      expect((await repo(THIRD).getTeam(id)).invitations).toEqual([]);
      // The invitee sees names and the team, not the email of whoever invited.
      expect(JSON.stringify(await repo(FOURTH).listMyInvitations())).not.toContain("@");
    });
  });

  describe("invitations", () => {
    it("invites by exact email (any case), shows it to the invitee, and needs an explicit accept", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Invite" });
      await repo(LEADER).inviteMember(id, ` ${EMAIL[MEMBER].toUpperCase()} `);
      const [mine] = (await repo(MEMBER).listMyInvitations()).filter((i) => i.teamId === id);
      expect(mine).toMatchObject({ teamId: id, teamName: "Invite", inviterName: "Atleta Demo" });
      expect(mine.invitedAt).toBe(clock);
      expect(await repo(MEMBER).countMyInvitations()).toBeGreaterThanOrEqual(1);
      // Pending is not membership.
      await expect(repo(MEMBER).getTeam(id)).rejects.toBeInstanceOf(NotFoundError);
      const [shown] = (await repo(LEADER).getTeam(id)).invitations;
      expect(shown).toEqual({ userId: MEMBER, name: "Atleta Dos", invitedAt: clock });

      expect(await repo(MEMBER).acceptInvitation(id)).toEqual({ teamId: id });
      expect((await repo(LEADER).getTeam(id)).members.map((m) => m.userId).sort()).toEqual([LEADER, MEMBER].sort());
      expect((await repo(LEADER).getTeam(id)).invitations).toEqual([]);
      expect((await repo(MEMBER).listMyInvitations()).some((i) => i.teamId === id)).toBe(false);
      // Answered once: accepting again finds nothing pending.
      await expect(repo(MEMBER).acceptInvitation(id)).rejects.toBeInstanceOf(NotFoundError);
      const [row] = await temp.db.select().from(teamInvitations).where(eq(teamInvitations.teamId, id));
      expect(row).toMatchObject({ status: "accepted", invitedBy: LEADER });
      expect(row.respondedAt).toBeInstanceOf(Date);
    });

    it("says so when no account has the email, and refuses members and guests", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Errors" });
      await expect(repo(LEADER).inviteMember(id, "nobody@nowhere.test")).rejects.toBeInstanceOf(UserNotFoundError);
      await expect(repo(LEADER).inviteMember(id, EMAIL[LEADER])).rejects.toMatchObject({ code: "already_member" });
      await expect(repo(undefined).inviteMember(id, EMAIL[MEMBER])).rejects.toBeInstanceOf(UnauthenticatedError);
      await join(id, MEMBER);
      await expect(repo(LEADER).inviteMember(id, EMAIL[MEMBER])).rejects.toMatchObject({ code: "already_member" });
    });

    it("is idempotent while pending and does not touch the invitation", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Idempotent" });
      await repo(LEADER).inviteMember(id, EMAIL[THIRD]);
      const [first] = await temp.db.select().from(teamInvitations).where(eq(teamInvitations.teamId, id));
      clock += 1000;
      await repo(LEADER).inviteMember(id, EMAIL[THIRD]);
      const rows = await temp.db.select().from(teamInvitations).where(eq(teamInvitations.teamId, id));
      expect(rows).toHaveLength(1);
      expect(rows[0].createdAt).toEqual(first.createdAt);
      expect((await repo(LEADER).getTeam(id)).invitations).toHaveLength(1);
    });

    it("lets the invitee decline and the leader cancel, and either can be invited again", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Answers" });
      await repo(LEADER).inviteMember(id, EMAIL[MEMBER]);
      await repo(MEMBER).declineInvitation(id);
      expect((await temp.db.select().from(teamInvitations).where(eq(teamInvitations.teamId, id)))[0].status).toBe("declined");
      await expect(repo(MEMBER).acceptInvitation(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(MEMBER).declineInvitation(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(MEMBER).getTeam(id)).rejects.toBeInstanceOf(NotFoundError);

      clock += 1000;
      await repo(LEADER).inviteMember(id, EMAIL[MEMBER]);
      const [reopened] = await temp.db.select().from(teamInvitations).where(eq(teamInvitations.teamId, id));
      expect(reopened).toMatchObject({ status: "pending", respondedAt: null });
      await repo(LEADER).cancelInvitation(id, MEMBER);
      expect((await temp.db.select().from(teamInvitations).where(eq(teamInvitations.teamId, id)))[0].status).toBe("cancelled");
      // A cancelled invitation cannot be accepted, and cancelling twice finds nothing.
      await expect(repo(MEMBER).acceptInvitation(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(LEADER).cancelInvitation(id, MEMBER)).rejects.toBeInstanceOf(NotFoundError);
      expect((await repo(LEADER).getTeam(id)).invitations).toEqual([]);

      await repo(LEADER).inviteMember(id, EMAIL[MEMBER]);
      await repo(MEMBER).acceptInvitation(id);
      expect((await repo(MEMBER).getTeam(id)).role).toBe("member");
    });

    it("cannot be answered by someone else, and a guest cannot answer", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Private" });
      await repo(LEADER).inviteMember(id, EMAIL[MEMBER]);
      await expect(repo(OUTSIDER).acceptInvitation(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(OUTSIDER).declineInvitation(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(OUTSIDER).cancelInvitation(id, MEMBER)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(undefined).acceptInvitation(id)).rejects.toBeInstanceOf(UnauthenticatedError);
      await expect(repo(undefined).countMyInvitations()).rejects.toBeInstanceOf(UnauthenticatedError);
      expect((await temp.db.select().from(teamInvitations).where(eq(teamInvitations.teamId, id)))[0].status).toBe("pending");
    });

    it("invites a member who left again, and refuses when the team is full", async () => {
      const id = await teamWithMember("Rejoin");
      await repo(MEMBER).leaveTeam(id);
      await join(id, MEMBER);
      expect((await repo(MEMBER).getTeam(id)).role).toBe("member");

      // Fill the team to its cap with direct inserts, then every way in is closed.
      const full = (await repo(LEADER).createTeam({ name: "Full" })).id;
      await repo(LEADER).inviteMember(full, EMAIL[THIRD]);
      const fillers = Array.from({ length: MAX_TEAM_MEMBERS - 1 }, (_, i) => `filler-${i}`);
      await temp.db.insert(users).values(fillers.map((f) => ({ id: f, name: f, email: `${f}@test.local` })));
      await temp.db.insert(teamMembers).values(fillers.map((f) => ({ teamId: full, userId: f, role: "member" as const })));
      await expect(repo(LEADER).inviteMember(full, EMAIL[MEMBER])).rejects.toMatchObject({ code: "team_full" });
      await expect(repo(THIRD).acceptInvitation(full)).rejects.toMatchObject({ code: "team_full" });
      await repo(THIRD).declineInvitation(full);
    });

    it("rate limits invitations per leader and reports it as data", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Limit" });
      const limiter = new DbRateLimiter(temp.db, now);
      const first = await inviteMemberLimited(temp.db, limiter, LEADER, { teamId: id, email: EMAIL[THIRD] });
      expect(first).toEqual({ ok: true, data: undefined });
      expect(await inviteMemberLimited(temp.db, limiter, LEADER, { teamId: id, email: "bad" })).toEqual({ ok: false, error: "invalid" });
      expect(await inviteMemberLimited(temp.db, limiter, LEADER, { teamId: id, email: "ghost@nowhere.test" })).toEqual({
        ok: false,
        error: "user_not_found",
      });
      const results = [];
      for (let i = 0; i < INVITE_SEND_LEADER_RULE.limit + 1; i++) {
        results.push(await inviteMemberLimited(temp.db, limiter, LEADER, { teamId: id, email: "ghost@nowhere.test" }));
      }
      expect(results.at(-1)).toEqual({ ok: false, error: "rate_limited" });
      // Another leader is unaffected, and a guest is answered without counting.
      const other = (await repo(MEMBER).createTeam({ name: "Other" })).id;
      expect((await inviteMemberLimited(temp.db, limiter, MEMBER, { teamId: other, email: EMAIL[THIRD] })).ok).toBe(true);
      expect(await inviteMemberLimited(temp.db, limiter, undefined, { teamId: id, email: EMAIL[THIRD] })).toEqual({
        ok: false,
        error: "unauthenticated",
      });
    });
  });

  describe("team sessions and linking", () => {
    it("lets only the leader create and delete team sessions", async () => {
      const id = await teamWithMember("Sessions");
      const tsId = await teamSession(id);
      const [listed] = await repo(MEMBER).listTeamSessions(id);
      expect(listed).toMatchObject({ id: tsId, date: DAY, name: null, attendeeCount: 0, attended: false });
      await expect(repo(MEMBER).deleteTeamSession(id, tsId)).rejects.toBeInstanceOf(ForbiddenError);
      await repo(LEADER).deleteTeamSession(id, tsId);
      expect(await repo(LEADER).listTeamSessions(id)).toEqual([]);
    });

    it("links an own session of the same date in any category, and refuses the rest", async () => {
      const id = await teamWithMember("Link");
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "link-ok", DAY, "bronce");
      await saveSession(MEMBER, "link-date", "2026-12-02", "bronce");
      await saveSession(OUTSIDER, "link-out", DAY, "bronce");

      await expect(repo(MEMBER).linkSession("link-date", tsId)).rejects.toBeInstanceOf(TeamConflictError);
      // Someone else's session looks like a missing one; a non-member cannot link to the team's session.
      await expect(repo(MEMBER).linkSession("link-out", tsId)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(OUTSIDER).linkSession("link-out", tsId)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(MEMBER).linkSession("link-ok", "missing")).rejects.toBeInstanceOf(NotFoundError);

      await repo(MEMBER).linkSession("link-ok", tsId);
      // A team is mixed: a session of another category on the same date joins the same team session.
      const [listed] = await repo(LEADER).listTeamSessions(id);
      expect(listed.attendeeCount).toBe(1);
      expect((await repo(MEMBER).listTeamSessions(id))[0].attended).toBe(true);

      await saveSession(LEADER, "link-lead-plata", DAY, "plata");
      await repo(LEADER).linkSession("link-lead-plata", tsId);
      const detail = await repo(MEMBER).getTeamSession(id, tsId);
      expect(rankAttendees(detail.attendees).ranked.map((r) => [r.userId, r.categoryId]).sort()).toEqual([
        [LEADER, "plata"],
        [MEMBER, "bronce"],
      ]);
    });

    it("keeps one session per member on a team session, and the owner can unlink", async () => {
      const id = await teamWithMember("One");
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "one-a", DAY, "bronce", 60);
      await saveSession(MEMBER, "one-b", DAY, "bronce", 72);
      await repo(MEMBER).linkSession("one-a", tsId);
      await repo(MEMBER).linkSession("one-b", tsId);
      const detail = await repo(MEMBER).getTeamSession(id, tsId);
      expect(rankAttendees(detail.attendees).ranked.map((r) => r.sessionId)).toEqual(["one-b"]);
      expect(detail.myCandidates.map((c) => [c.id, c.linked]).sort()).toEqual([["one-a", false], ["one-b", true]]);

      await expect(repo(LEADER).unlinkSession("one-b")).rejects.toBeInstanceOf(NotFoundError);
      await repo(MEMBER).unlinkSession("one-b");
      expect((await repo(MEMBER).getTeamSession(id, tsId)).attendees).toEqual([]);
    });

    it("lists the team sessions of my teams on that date only, for the session form", async () => {
      const id = await teamWithMember("Form");
      const tsId = await teamSession(id, "2026-12-09");
      await teamSession(id, "2026-12-10");
      const other = (await repo(LEADER).createTeam({ name: "Otro" })).id;
      await repo(LEADER).createTeamSession({ teamId: other, date: "2026-12-09" });

      const options = await repo(MEMBER).listLinkableTeamSessions("2026-12-09");
      expect(options.hasTeams).toBe(true);
      expect(options.sessions.map((o) => [o.id, o.teamName])).toEqual([[tsId, "Form"]]);
      expect(await repo(MEMBER).listLinkableTeamSessions("2026-12-11")).toEqual({ hasTeams: true, sessions: [] });
      expect(await repo(OUTSIDER).listLinkableTeamSessions("2026-12-09")).toEqual({ hasTeams: false, sessions: [] });
    });

    it("shows only attendees, with reps per station and the ranking of the day", async () => {
      const id = await teamWithMember("Detail");
      await repo(LEADER).transferLeadership(id, MEMBER);
      // Roles swapped: MEMBER leads and may create sessions.
      const tsId = (await repo(MEMBER).createTeamSession({ teamId: id, date: DAY })).id;
      await saveSession(LEADER, "d-leader", DAY, "bronce", 90);
      await saveSession(MEMBER, "d-member", DAY, "bronce", 100);
      await saveSession(MEMBER, "d-other-day", "2026-12-03", "bronce", 200);
      await repo(LEADER).linkSession("d-leader", tsId);
      await repo(MEMBER).linkSession("d-member", tsId);

      const detail = await repo(LEADER).getTeamSession(id, tsId);
      expect(rankAttendees(detail.attendees).ranked.map((r) => [r.userId, r.rank, r.totalReps])).toEqual([
        [MEMBER, 1, 100],
        [LEADER, 2, 90],
      ]);
      expect(rankAttendees(detail.attendees).ranked[0].results).toHaveLength(6);
      expect(rankAttendees(detail.attendees).unranked).toEqual([]);
    });

    it("returns a flat attendee list with each one's own stations, category and sex", async () => {
      const id = await teamWithMember("Flat");
      const day = "2026-12-15";
      const tsId = await teamSession(id, day);
      await saveSession(LEADER, "flat-l", day, "bronce", 90);
      await saveSession(MEMBER, "flat-m", day, "plata", 120);
      await repo(LEADER).linkSession("flat-l", tsId);
      await repo(MEMBER).linkSession("flat-m", tsId);

      const detail = await repo(LEADER).getTeamSession(id, tsId);
      expect(detail).not.toHaveProperty("ranked");
      const byId = new Map(detail.attendees.map((a) => [a.sessionId, a]));
      expect(byId.get("flat-l")).toMatchObject({ userId: LEADER, categoryId: "bronce", sex: "male", totalReps: 90, former: false });
      expect(byId.get("flat-m")).toMatchObject({ userId: MEMBER, categoryId: "plata", sex: "female", totalReps: 120 });
      for (const attendee of detail.attendees) {
        expect(attendee.results).toHaveLength(6);
        expect(attendee.results.reduce((sum, r) => sum + (r.reps ?? 0), 0)).toBe(attendee.totalReps);
      }
      // Plata and Bronce stations are different exercises: nobody gets the other one's rows.
      expect(byId.get("flat-l")?.results.map((r) => r.exerciseId)).not.toEqual(byId.get("flat-m")?.results.map((r) => r.exerciseId));
      // The picker for linking later carries the category.
      await saveSession(MEMBER, "flat-m2", day, "oro");
      const mine = (await repo(MEMBER).getTeamSession(id, tsId)).myCandidates;
      expect(mine.map((c) => [c.id, c.categoryId]).sort()).toEqual([["flat-m", "plata"], ["flat-m2", "oro"]]);
    });

    it("lists an attendee with an incomplete session without ranking them", async () => {
      const id = await teamWithMember("Incomplete");
      const tsId = await teamSession(id);
      await new DbRepository(temp.db, MEMBER).upsertSession(
        makeSession("inc", DAY, "bronce", [5, 5, null, null, null, null]),
      );
      await repo(MEMBER).linkSession("inc", tsId);
      const detail = await repo(LEADER).getTeamSession(id, tsId);
      expect(rankAttendees(detail.attendees).ranked).toEqual([]);
      expect(rankAttendees(detail.attendees).unranked.map((u) => u.userId)).toEqual([MEMBER]);
    });

    it("keeps the links of a removed or departed member as a record", async () => {
      const id = await teamWithMember("Gone");
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "gone-1", DAY, "bronce", 80);
      await saveSession(LEADER, "gone-L", DAY, "bronce", 70);
      await repo(MEMBER).linkSession("gone-1", tsId);
      await repo(LEADER).linkSession("gone-L", tsId);

      await repo(LEADER).removeMember(id, MEMBER);
      const [row] = await temp.db.select().from(sessions).where(eq(sessions.id, "gone-1"));
      expect(row.teamSessionId).toBe(tsId);
      expect((await new DbRepository(temp.db, MEMBER).load()).sessions.some((s) => s.id === "gone-1")).toBe(true);

      // The historical detail still lists them, flagged as a former member, and the count keeps them.
      const detail = await repo(LEADER).getTeamSession(id, tsId);
      expect(rankAttendees(detail.attendees).ranked.map((r) => [r.userId, r.rank, r.former])).toEqual([
        [MEMBER, 1, true],
        [LEADER, 2, false],
      ]);
      expect((await repo(LEADER).listTeamSessions(id))[0].attendeeCount).toBe(2);
      // They are gone from the ranking and cannot read the team any more.
      expect((await repo(LEADER).getRankingCandidates(id)).candidates.map((c) => c.userId)).toEqual([LEADER]);
      await expect(repo(MEMBER).getTeam(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(MEMBER).getTeamSession(id, tsId)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(MEMBER).listTeamSessions(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(MEMBER).getRankingCandidates(id)).rejects.toBeInstanceOf(NotFoundError);

      // A member who leaves on their own keeps their link too, and a rejoined member is a member again.
      const second = await teamWithMember("Gone2");
      const secondTs = await teamSession(second);
      await saveSession(MEMBER, "gone-2", DAY, "bronce");
      await repo(MEMBER).linkSession("gone-2", secondTs);
      await repo(MEMBER).leaveTeam(second);
      expect((await temp.db.select().from(sessions).where(eq(sessions.id, "gone-2")))[0].teamSessionId).toBe(secondTs);
      expect((await repo(LEADER).getTeamSession(second, secondTs)).attendees.map((a) => a.former)).toEqual([true]);
    });

    it("lets only a current member unlink; after leaving the record stays", async () => {
      const id = await teamWithMember("Unlink");
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "ul-1", DAY, "bronce");
      await repo(MEMBER).linkSession("ul-1", tsId);
      await repo(MEMBER).leaveTeam(id);
      await expect(repo(MEMBER).unlinkSession("ul-1")).rejects.toBeInstanceOf(TeamConflictError);
      expect((await temp.db.select().from(sessions).where(eq(sessions.id, "ul-1")))[0].teamSessionId).toBe(tsId);
      // An unlinked session is a harmless no-op.
      await saveSession(MEMBER, "ul-2", DAY, "bronce");
      await expect(repo(MEMBER).unlinkSession("ul-2")).resolves.toBeUndefined();
    });

    it("lists where my sessions were linked, flagging whether I can still open the team", async () => {
      const id = await teamWithMember("Labels");
      const tsId = (await repo(LEADER).createTeamSession({ teamId: id, date: DAY, name: "Circuito" })).id;
      await saveSession(MEMBER, "lb-1", DAY, "bronce");
      await saveSession(MEMBER, "lb-free", "2026-12-20", "bronce");
      await repo(MEMBER).linkSession("lb-1", tsId);
      const expected = { sessionId: "lb-1", teamId: id, teamName: "Labels", teamSessionId: tsId, teamSessionName: "Circuito", date: DAY };
      // The users are shared by the whole file, so look at this team's links only.
      const here = async (userId: string) =>
        (await repo(userId).listMySessionTeamLinks()).filter((link) => link.teamId === id);
      expect(await here(MEMBER)).toEqual([{ ...expected, member: true }]);
      await repo(MEMBER).leaveTeam(id);
      expect(await here(MEMBER)).toEqual([{ ...expected, member: false }]);
      expect(await here(LEADER)).toEqual([]);
      await expect(repo(undefined).listMySessionTeamLinks()).rejects.toBeInstanceOf(UnauthenticatedError);
    });

    it("drops the link when an edit moves the session off the team session's date", async () => {
      const id = await teamWithMember("Edit");
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "edit-1", DAY, "bronce");
      await repo(MEMBER).linkSession("edit-1", tsId);
      const dbRepo = new DbRepository(temp.db, MEMBER);
      const [saved] = (await dbRepo.load()).sessions.filter((s) => s.id === "edit-1");
      await dbRepo.upsertSession({ ...saved, notes: "same day" });
      expect((await temp.db.select().from(sessions).where(eq(sessions.id, "edit-1")))[0].teamSessionId).toBe(tsId);
      await dbRepo.upsertSession({ ...saved, date: "2026-12-05" });
      expect((await temp.db.select().from(sessions).where(eq(sessions.id, "edit-1")))[0].teamSessionId).toBeNull();
    });
  });

  describe("ranking candidates", () => {
    it("counts only sessions linked to this team's sessions", async () => {
      const id = await teamWithMember("Ranking");
      const tsId = await teamSession(id, "2026-12-05");
      const incompleteTs = await teamSession(id, "2026-12-07");
      await saveSession(MEMBER, "rk-1", "2026-12-04", "bronce", 150);
      await saveSession(MEMBER, "rk-2", "2026-12-05", "bronce", 250);
      await saveSession(MEMBER, "rk-3", "2026-12-05", "bronce", 400);
      await saveSession(LEADER, "rk-leader", "2026-12-04", "bronce", 300);
      await saveSession(OUTSIDER, "rk-out", "2026-12-05", "bronce", 500);
      await new DbRepository(temp.db, MEMBER).upsertSession(
        makeSession("rk-inc", "2026-12-07", "bronce", [50, 50, 50, 50, 50, null]),
      );
      await repo(MEMBER).linkSession("rk-2", tsId);
      await repo(MEMBER).linkSession("rk-inc", incompleteTs);

      const { candidates } = await repo(LEADER).getRankingCandidates(id);
      // Unlinked sessions (rk-1, rk-3, the leader's own) never count; the incomplete one is dropped.
      expect(candidates.map((c) => c.sessionId)).toEqual(["rk-2"]);
      expect(candidates.some((c) => c.userId === LEADER)).toBe(false);
      expect(candidates.every((c) => c.complete)).toBe(true);
      expect(candidates[0]).not.toHaveProperty("tiebreakReps");
    });

    it("ignores sessions linked to another team's sessions", async () => {
      const id = await teamWithMember("RankMine");
      const other = await teamWithMember("RankOther");
      const otherTs = await teamSession(other, "2026-12-06");
      await saveSession(MEMBER, "ro-1", "2026-12-06", "bronce", 120);
      await repo(MEMBER).linkSession("ro-1", otherTs);
      expect((await repo(LEADER).getRankingCandidates(id)).candidates).toEqual([]);
      expect((await repo(LEADER).getRankingCandidates(other)).candidates.map((c) => c.sessionId)).toEqual(["ro-1"]);
    });

    it("stops counting a member who left", async () => {
      const id = await teamWithMember("RankLeave");
      const tsId = await teamSession(id, "2026-12-04");
      await saveSession(MEMBER, "rl-1", "2026-12-04", "bronce", 100);
      await repo(MEMBER).linkSession("rl-1", tsId);
      expect((await repo(LEADER).getRankingCandidates(id)).candidates).toHaveLength(1);
      await repo(MEMBER).leaveTeam(id);
      const { candidates } = await repo(LEADER).getRankingCandidates(id);
      expect(candidates.some((c) => c.userId === MEMBER)).toBe(false);
    });
  });

  describe("cascades", () => {
    it("deleting a team removes its invites and team sessions and nulls the links", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Cascade" });
      await join(id, MEMBER);
      await repo(LEADER).inviteMember(id, EMAIL[THIRD]);
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "casc-1", DAY, "bronce");
      await repo(MEMBER).linkSession("casc-1", tsId);

      await repo(MEMBER).leaveTeam(id);
      expect(await repo(LEADER).leaveTeam(id)).toEqual({ deleted: true });

      expect(await temp.db.select().from(teamSessions).where(eq(teamSessions.teamId, id))).toHaveLength(0);
      expect(await temp.db.select().from(teamInvitations).where(eq(teamInvitations.teamId, id))).toHaveLength(0);
      expect(await temp.db.select().from(teamMembers).where(eq(teamMembers.teamId, id))).toHaveLength(0);
      expect((await temp.db.select().from(sessions).where(eq(sessions.id, "casc-1")))[0].teamSessionId).toBeNull();
    });

    it("deleting a team session nulls the links of its attendees", async () => {
      const id = await teamWithMember("CascadeTs");
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "casc-2", DAY, "bronce");
      await repo(MEMBER).linkSession("casc-2", tsId);
      await repo(LEADER).deleteTeamSession(id, tsId);
      expect((await temp.db.select().from(sessions).where(eq(sessions.id, "casc-2")))[0].teamSessionId).toBeNull();
    });

    it("deleting an account removes its memberships, hands a led team to the longest-standing member, and deletes a team it led alone", async () => {
      const shared = await teamWithMember("Heir");
      const lonely = (await repo(THIRD).createTeam({ name: "Lonely" })).id;
      const tsId = await teamSession(shared);
      await saveSession(THIRD, "acc-1", DAY, "bronce");
      await join(shared, THIRD);
      await repo(THIRD).linkSession("acc-1", tsId);

      // LEADER leads `shared` (with MEMBER and THIRD): deleting that account promotes MEMBER (joined first).
      await temp.db.insert(users).values({ id: "doomed", name: "Doomed", email: "doomed@test.local" });
      const { id: doomedTeam } = await repo("doomed").createTeam({ name: "Doomed team" });
      await join(doomedTeam, MEMBER, "doomed");
      await join(doomedTeam, THIRD, "doomed");

      await new DbRepository(temp.db, "doomed").deleteAccount();
      const detail = await repo(MEMBER).getTeam(doomedTeam);
      expect(detail.role).toBe("leader");
      expect(detail.members.map((m) => m.userId).sort()).toEqual([MEMBER, THIRD].sort());

      await new DbRepository(temp.db, THIRD).deleteAccount();
      expect(await temp.db.select().from(teams).where(eq(teams.id, lonely))).toHaveLength(0);
      expect((await repo(LEADER).getTeamSession(shared, tsId)).attendees).toEqual([]);
      expect((await repo(LEADER).getTeam(shared)).members.map((m) => m.userId)).not.toContain(THIRD);
    });
  });
});
