import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { sessions, teamInvites, teamMembers, teamSessions, teams, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed/seed";
import { INVITE_TTL_MS } from "@/domain/teams";
import { InviteInvalidError, NotLeaderError, TeamConflictError, UnauthenticatedError } from "@/server/teams/errors";
import { acceptInviteLimited, previewInviteLimited } from "@/server/teams/inviteLimit";
import { DbRateLimiter } from "@/server/security/rateLimit";
import { makeSession, repsFor } from "@/test/fixtures";
import { createTempDb, type TempDb } from "@/test/tempDb";
import { DbRepository, NotFoundError } from "./dbRepository";
import { TeamsRepository, generateInviteCode } from "./teamsRepository";

const LEADER = "demo-atleta";
const MEMBER = "demo-atleta2";
const OUTSIDER = "demo-admin";
const THIRD = "test-third";
const DAY = "2026-12-01";

describe("TeamsRepository", () => {
  let temp: TempDb;
  let clock = 1_800_000_000_000;
  const now = () => clock;
  const repo = (userId: string | undefined) => new TeamsRepository(temp.db, userId, now);

  beforeAll(async () => {
    temp = await createTempDb();
    await seedDatabase(temp.db, { bcryptRounds: 4 });
    await temp.db
      .insert(users)
      .values({ id: THIRD, name: "Tercero", email: "third@test.local", sex: "male", mainCategory: "bronce" });
  });
  afterAll(() => temp.cleanup());

  /** A team led by LEADER, with MEMBER joined through an invite. */
  async function teamWithMember(name = "Equipo") {
    const { id } = await repo(LEADER).createTeam({ name, sex: "mixed" });
    const { code } = await repo(LEADER).createInvite(id);
    await repo(MEMBER).acceptInvite(code);
    return id;
  }

  async function saveSession(userId: string, id: string, date: string, category: "bronce" | "plata", total = 66) {
    await new DbRepository(temp.db, userId).upsertSession(makeSession(id, date, category, repsFor(total)));
  }

  async function teamSession(teamId: string, date = DAY, categoryId: "bronce" | "plata" = "bronce") {
    return (await repo(LEADER).createTeamSession({ teamId, date, categoryId })).id;
  }

  describe("teams and membership", () => {
    it("creates a team with the creator as leader and lists it only for its members", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Alpha", categoryId: "oro", sex: "female" });
      const detail = await repo(LEADER).getTeam(id);
      expect(detail).toMatchObject({ name: "Alpha", categoryId: "oro", sex: "female", role: "leader" });
      expect(detail.members.map((m) => [m.userId, m.role])).toEqual([[LEADER, "leader"]]);
      expect((await repo(LEADER).listMyTeams()).some((t) => t.id === id)).toBe(true);
      expect((await repo(OUTSIDER).listMyTeams()).some((t) => t.id === id)).toBe(false);
    });

    it("rejects a guest and an unknown category", async () => {
      await expect(repo(undefined).createTeam({ name: "X", sex: "mixed" })).rejects.toBeInstanceOf(UnauthenticatedError);
      await expect(repo(undefined).listMyTeams()).rejects.toBeInstanceOf(UnauthenticatedError);
      await expect(repo(LEADER).createTeam({ name: "X", categoryId: "nope" as never, sex: "mixed" })).rejects.toThrow();
    });

    it("hides the team from non-members on every read, as if it did not exist", async () => {
      const id = await teamWithMember("Privado");
      const tsId = await teamSession(id);
      const outsider = repo(OUTSIDER);
      await expect(outsider.getTeam(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.listTeamSessions(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.getTeamSession(id, tsId)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.getRankingCandidates(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.createInvite(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.removeMember(id, MEMBER)).rejects.toBeInstanceOf(NotFoundError);
      await expect(outsider.leaveTeam(id)).rejects.toBeInstanceOf(NotFoundError);
    });

    it("keeps the invite hidden from members and gives every management action to the leader only", async () => {
      const id = await teamWithMember("Gestion");
      const member = repo(MEMBER);
      expect((await member.getTeam(id)).invite).toBeNull();
      expect((await repo(LEADER).getTeam(id)).invite).not.toBeNull();
      await expect(member.createInvite(id)).rejects.toBeInstanceOf(NotLeaderError);
      await expect(member.revokeInvites(id)).rejects.toBeInstanceOf(NotLeaderError);
      await expect(member.removeMember(id, LEADER)).rejects.toBeInstanceOf(NotLeaderError);
      await expect(member.transferLeadership(id, MEMBER)).rejects.toBeInstanceOf(NotLeaderError);
      await expect(member.createTeamSession({ teamId: id, date: DAY, categoryId: "bronce" })).rejects.toBeInstanceOf(
        NotLeaderError,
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

    it("transfers leadership to a member only", async () => {
      const id = await teamWithMember("Transfer");
      await expect(repo(LEADER).transferLeadership(id, OUTSIDER)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(LEADER).transferLeadership(id, LEADER)).rejects.toBeInstanceOf(TeamConflictError);
      await repo(LEADER).transferLeadership(id, MEMBER);
      const detail = await repo(MEMBER).getTeam(id);
      expect(detail.role).toBe("leader");
      expect(detail.members.find((m) => m.userId === LEADER)?.role).toBe("member");
      await expect(repo(LEADER).createInvite(id)).rejects.toBeInstanceOf(NotLeaderError);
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

  describe("invites", () => {
    it("generates unguessable, distinct codes", () => {
      const codes = new Set(Array.from({ length: 50 }, generateInviteCode));
      expect(codes.size).toBe(50);
      for (const code of codes) expect(code).toMatch(/^[A-Za-z0-9_-]{24}$/);
    });

    it("needs an explicit accept, and accepting twice is harmless", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Invite", sex: "mixed" });
      const { code } = await repo(LEADER).createInvite(id);
      const preview = await repo(MEMBER).previewInvite(code);
      expect(preview).toMatchObject({ teamId: id, teamName: "Invite", memberCount: 1, alreadyMember: false });
      await expect(repo(MEMBER).getTeam(id)).rejects.toBeInstanceOf(NotFoundError);
      await repo(MEMBER).acceptInvite(code);
      await repo(MEMBER).acceptInvite(code);
      expect((await repo(LEADER).getTeam(id)).members).toHaveLength(2);
      expect((await repo(MEMBER).previewInvite(code)).alreadyMember).toBe(true);
    });

    it("refuses unknown, revoked, replaced and expired codes with one error", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Codes", sex: "mixed" });
      await expect(repo(MEMBER).acceptInvite("x".repeat(24))).rejects.toBeInstanceOf(InviteInvalidError);

      const first = await repo(LEADER).createInvite(id);
      const second = await repo(LEADER).createInvite(id);
      await expect(repo(MEMBER).acceptInvite(first.code)).rejects.toBeInstanceOf(InviteInvalidError);

      await repo(LEADER).revokeInvites(id);
      await expect(repo(MEMBER).acceptInvite(second.code)).rejects.toBeInstanceOf(InviteInvalidError);
      expect((await repo(LEADER).getTeam(id)).invite).toBeNull();

      const third = await repo(LEADER).createInvite(id);
      expect(third.expiresAt).toBe(clock + INVITE_TTL_MS);
      clock += INVITE_TTL_MS + 1;
      await expect(repo(MEMBER).acceptInvite(third.code)).rejects.toBeInstanceOf(InviteInvalidError);
      await expect(repo(MEMBER).previewInvite(third.code)).rejects.toBeInstanceOf(InviteInvalidError);
      expect((await repo(LEADER).getTeam(id)).invite).toBeNull();
    });

    it("needs a signed-in user to accept", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Guest", sex: "mixed" });
      const { code } = await repo(LEADER).createInvite(id);
      await expect(repo(undefined).acceptInvite(code)).rejects.toBeInstanceOf(UnauthenticatedError);
    });

    it("rate limits acceptance per user and reports it as data", async () => {
      const { id } = await repo(LEADER).createTeam({ name: "Limit", sex: "mixed" });
      const { code } = await repo(LEADER).createInvite(id);
      const limiter = new DbRateLimiter(temp.db, now);
      expect(await acceptInviteLimited(temp.db, limiter, THIRD, { code })).toEqual({ ok: true, data: { teamId: id } });
      expect(await acceptInviteLimited(temp.db, limiter, THIRD, { code: "short" })).toEqual({ ok: false, error: "invalid" });
      const bad = { code: "z".repeat(24) };
      const results = [];
      for (let i = 0; i < 12; i++) results.push(await acceptInviteLimited(temp.db, limiter, THIRD, bad));
      expect(results.at(-1)).toEqual({ ok: false, error: "rate_limited" });
      expect(results[0]).toEqual({ ok: false, error: "invite_invalid" });
      expect(await previewInviteLimited(temp.db, limiter, THIRD, code)).toEqual({ ok: false, error: "rate_limited" });
      // Another user is unaffected.
      expect((await previewInviteLimited(temp.db, limiter, MEMBER, code)).ok).toBe(true);
    });
  });

  describe("team sessions and linking", () => {
    it("lets only the leader create and delete team sessions, validating the category", async () => {
      const id = await teamWithMember("Sessions");
      await expect(repo(LEADER).createTeamSession({ teamId: id, date: DAY, categoryId: "nope" as never })).rejects.toThrow();
      const tsId = await teamSession(id);
      const [listed] = await repo(MEMBER).listTeamSessions(id);
      expect(listed).toMatchObject({ id: tsId, date: DAY, categoryId: "bronce", attendeeCount: 0, attended: false });
      await expect(repo(MEMBER).deleteTeamSession(id, tsId)).rejects.toBeInstanceOf(NotLeaderError);
      await repo(LEADER).deleteTeamSession(id, tsId);
      expect(await repo(LEADER).listTeamSessions(id)).toEqual([]);
    });

    it("links an own session with matching date and category, and refuses the rest", async () => {
      const id = await teamWithMember("Link");
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "link-ok", DAY, "bronce");
      await saveSession(MEMBER, "link-date", "2026-12-02", "bronce");
      await saveSession(MEMBER, "link-cat", DAY, "plata");
      await saveSession(OUTSIDER, "link-out", DAY, "bronce");

      await expect(repo(MEMBER).linkSession("link-date", tsId)).rejects.toBeInstanceOf(TeamConflictError);
      await expect(repo(MEMBER).linkSession("link-cat", tsId)).rejects.toBeInstanceOf(TeamConflictError);
      // Someone else's session looks like a missing one; a non-member cannot link to the team's session.
      await expect(repo(MEMBER).linkSession("link-out", tsId)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(OUTSIDER).linkSession("link-out", tsId)).rejects.toBeInstanceOf(NotFoundError);
      await expect(repo(MEMBER).linkSession("link-ok", "missing")).rejects.toBeInstanceOf(NotFoundError);

      await repo(MEMBER).linkSession("link-ok", tsId);
      const [listed] = await repo(LEADER).listTeamSessions(id);
      expect(listed.attendeeCount).toBe(1);
      expect((await repo(MEMBER).listTeamSessions(id))[0].attended).toBe(true);
    });

    it("keeps one session per member on a team session, and the owner can unlink", async () => {
      const id = await teamWithMember("One");
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "one-a", DAY, "bronce", 60);
      await saveSession(MEMBER, "one-b", DAY, "bronce", 72);
      await repo(MEMBER).linkSession("one-a", tsId);
      await repo(MEMBER).linkSession("one-b", tsId);
      const detail = await repo(MEMBER).getTeamSession(id, tsId);
      expect(detail.ranked.map((r) => r.sessionId)).toEqual(["one-b"]);
      expect(detail.myCandidates.map((c) => [c.id, c.linked]).sort()).toEqual([["one-a", false], ["one-b", true]]);

      await expect(repo(LEADER).unlinkSession("one-b")).rejects.toBeInstanceOf(NotFoundError);
      await repo(MEMBER).unlinkSession("one-b");
      expect((await repo(MEMBER).getTeamSession(id, tsId)).ranked).toEqual([]);
    });

    it("lists the matching team sessions of my teams only, for the session form", async () => {
      const id = await teamWithMember("Form");
      const tsId = await teamSession(id, "2026-12-09", "plata");
      await teamSession(id, "2026-12-10", "plata");
      const other = (await repo(LEADER).createTeam({ name: "Otro", sex: "mixed" })).id;
      await repo(LEADER).createTeamSession({ teamId: other, date: "2026-12-09", categoryId: "plata" });

      const options = await repo(MEMBER).listLinkableTeamSessions("2026-12-09", "plata");
      expect(options.map((o) => [o.id, o.teamName])).toEqual([[tsId, "Form"]]);
      expect(await repo(MEMBER).listLinkableTeamSessions("2026-12-09", "bronce")).toEqual([]);
      expect(await repo(OUTSIDER).listLinkableTeamSessions("2026-12-09", "plata")).toEqual([]);
    });

    it("shows only attendees, with reps per station and the ranking of the day", async () => {
      const id = await teamWithMember("Detail");
      await repo(LEADER).transferLeadership(id, MEMBER);
      // Roles swapped: MEMBER leads and may create sessions.
      const tsId = (await repo(MEMBER).createTeamSession({ teamId: id, date: DAY, categoryId: "bronce" })).id;
      await saveSession(LEADER, "d-leader", DAY, "bronce", 90);
      await saveSession(MEMBER, "d-member", DAY, "bronce", 100);
      await saveSession(MEMBER, "d-other-day", "2026-12-03", "bronce", 200);
      await repo(LEADER).linkSession("d-leader", tsId);
      await repo(MEMBER).linkSession("d-member", tsId);

      const detail = await repo(LEADER).getTeamSession(id, tsId);
      expect(detail.ranked.map((r) => [r.userId, r.rank, r.totalReps])).toEqual([
        [MEMBER, 1, 100],
        [LEADER, 2, 90],
      ]);
      expect(detail.ranked[0].results).toHaveLength(6);
      expect(detail.unranked).toEqual([]);
    });

    it("lists an attendee with an incomplete session without ranking them", async () => {
      const id = await teamWithMember("Incomplete");
      const tsId = await teamSession(id);
      await new DbRepository(temp.db, MEMBER).upsertSession(
        makeSession("inc", DAY, "bronce", [5, 5, null, null, null, null]),
      );
      await repo(MEMBER).linkSession("inc", tsId);
      const detail = await repo(LEADER).getTeamSession(id, tsId);
      expect(detail.ranked).toEqual([]);
      expect(detail.unranked.map((u) => u.userId)).toEqual([MEMBER]);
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
      expect(detail.ranked.map((r) => [r.userId, r.rank, r.former])).toEqual([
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
      expect((await repo(LEADER).getTeamSession(second, secondTs)).ranked.map((r) => r.former)).toEqual([true]);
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
      const tsId = (await repo(LEADER).createTeamSession({ teamId: id, date: DAY, categoryId: "bronce", name: "Circuito" })).id;
      await saveSession(MEMBER, "lb-1", DAY, "bronce");
      await saveSession(MEMBER, "lb-free", "2026-12-20", "bronce");
      await repo(MEMBER).linkSession("lb-1", tsId);
      const expected = { sessionId: "lb-1", teamId: id, teamName: "Labels", teamSessionId: tsId, teamSessionName: "Circuito", date: DAY, categoryId: "bronce" };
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
    it("counts only sessions linked to this team's sessions, with the tie-break reps", async () => {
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
      // repsFor(250) puts 41 reps on every station but the first; the tie-break is the last station.
      expect(candidates[0].tiebreakReps).toBe(41);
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
      const { id } = await repo(LEADER).createTeam({ name: "Cascade", sex: "mixed" });
      const { code } = await repo(LEADER).createInvite(id);
      await repo(MEMBER).acceptInvite(code);
      const tsId = await teamSession(id);
      await saveSession(MEMBER, "casc-1", DAY, "bronce");
      await repo(MEMBER).linkSession("casc-1", tsId);

      await repo(MEMBER).leaveTeam(id);
      expect(await repo(LEADER).leaveTeam(id)).toEqual({ deleted: true });

      expect(await temp.db.select().from(teamSessions).where(eq(teamSessions.teamId, id))).toHaveLength(0);
      expect(await temp.db.select().from(teamInvites).where(eq(teamInvites.teamId, id))).toHaveLength(0);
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
      const lonely = (await repo(THIRD).createTeam({ name: "Lonely", sex: "mixed" })).id;
      const tsId = await teamSession(shared);
      await saveSession(THIRD, "acc-1", DAY, "bronce");
      await repo(LEADER).createInvite(shared).then(({ code }) => repo(THIRD).acceptInvite(code));
      await repo(THIRD).linkSession("acc-1", tsId);

      // LEADER leads `shared` (with MEMBER and THIRD): deleting that account promotes MEMBER (joined first).
      await temp.db.insert(users).values({ id: "doomed", name: "Doomed", email: "doomed@test.local" });
      const { id: doomedTeam } = await repo("doomed").createTeam({ name: "Doomed team", sex: "mixed" });
      const { code } = await repo("doomed").createInvite(doomedTeam);
      await repo(MEMBER).acceptInvite(code);
      await repo(THIRD).acceptInvite(code);

      await new DbRepository(temp.db, "doomed").deleteAccount();
      const detail = await repo(MEMBER).getTeam(doomedTeam);
      expect(detail.role).toBe("leader");
      expect(detail.members.map((m) => m.userId).sort()).toEqual([MEMBER, THIRD].sort());

      await new DbRepository(temp.db, THIRD).deleteAccount();
      expect(await temp.db.select().from(teams).where(eq(teams.id, lonely))).toHaveLength(0);
      expect((await repo(LEADER).getTeamSession(shared, tsId)).ranked).toEqual([]);
      expect((await repo(LEADER).getTeam(shared)).members.map((m) => m.userId)).not.toContain(THIRD);
    });
  });
});
