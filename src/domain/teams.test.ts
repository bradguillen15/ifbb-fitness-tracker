import { describe, expect, it } from "vitest";
import {
  buildTeamRanking,
  ASSIGNABLE_ROLES,
  ROLE_ORDER,
  TEAM_ROLES,
  canLinkSession,
  canManageTeam,
  canRemoveMember,
  canSetRole,
  canTransferLeadership,
  compareCandidates,
  INVITATION_STATUSES,
  DEFAULT_RANKING_FILTERS,
  isInvitationOpen,
  leaveOutcome,
  rankAttendees,
  rankCandidates,
  reduceToGroupBests,
  type RankCandidate,
  type RankingFilters,
} from "./teams";

function candidate(userId: string, totalReps: number, overrides: Partial<RankCandidate> = {}): RankCandidate {
  return {
    userId,
    name: userId.toUpperCase(),
    sex: "male",
    sessionId: `${userId}-${totalReps}-${overrides.date ?? "2026-11-01"}`,
    date: "2026-11-01",
    categoryId: "bronce",
    type: "training",
    totalReps,
    complete: true,
    ...overrides,
  };
}

const order = (entries: { userId: string; rank: number }[]) => entries.map((e) => `${e.userId}:${e.rank}`);

describe("invitations", () => {
  it("only a pending invitation can still be answered", () => {
    expect(INVITATION_STATUSES).toEqual(["pending", "accepted", "declined", "cancelled"]);
    expect(INVITATION_STATUSES.filter(isInvitationOpen)).toEqual(["pending"]);
  });
});

describe("canLinkSession", () => {
  it("needs the same date and ignores the category", () => {
    const team = { date: "2026-11-01" };
    expect(canLinkSession({ date: "2026-11-01" }, team)).toBe(true);
    expect(canLinkSession({ date: "2026-11-02" }, team)).toBe(false);
    // Extra fields (a session carries its category) do not matter.
    expect(canLinkSession({ date: "2026-11-01", categoryId: "oro" } as { date: string }, team)).toBe(true);
  });
});

describe("team roles and permissions", () => {
  it("has leader, sub-leader and member, ordered in that way", () => {
    expect(TEAM_ROLES).toEqual(["leader", "subleader", "member"]);
    expect([...TEAM_ROLES].sort((a, b) => ROLE_ORDER[b] - ROLE_ORDER[a])).toEqual(["member", "subleader", "leader"]);
    expect(ASSIGNABLE_ROLES).toEqual(["subleader", "member"]);
  });

  it("lets the leader and sub-leaders manage the team, and plain members only take part", () => {
    expect(canManageTeam("leader")).toBe(true);
    expect(canManageTeam("subleader")).toBe(true);
    expect(canManageTeam("member")).toBe(false);
  });

  it("lets the leader remove anyone but the leader, a sub-leader only plain members, a member nobody", () => {
    const table = TEAM_ROLES.map((actor) => TEAM_ROLES.map((target) => canRemoveMember(actor, target)));
    //            target: leader  subleader member
    expect(table).toEqual([
      [false, true, true], // leader
      [false, false, true], // subleader
      [false, false, false], // member
    ]);
  });

  it("lets only the leader appoint or dismiss sub-leaders, and never touch the leader or repeat a role", () => {
    expect(canSetRole("leader", "member", "subleader")).toBe(true);
    expect(canSetRole("leader", "subleader", "member")).toBe(true);
    expect(canSetRole("leader", "subleader", "subleader")).toBe(false);
    expect(canSetRole("leader", "member", "member")).toBe(false);
    expect(canSetRole("leader", "leader", "member")).toBe(false);
    for (const actor of ["subleader", "member"] as const) {
      expect(canSetRole(actor, "member", "subleader")).toBe(false);
      expect(canSetRole(actor, "subleader", "member")).toBe(false);
    }
  });

  it("lets only the leader hand over the leadership, to a sub-leader or a member", () => {
    expect(canTransferLeadership("leader", "subleader")).toBe(true);
    expect(canTransferLeadership("leader", "member")).toBe(true);
    expect(canTransferLeadership("leader", "leader")).toBe(false);
    expect(canTransferLeadership("subleader", "member")).toBe(false);
    expect(canTransferLeadership("member", "subleader")).toBe(false);
  });
});

describe("leaveOutcome", () => {
  it("makes the leader transfer first, unless alone", () => {
    expect(leaveOutcome("member", 5)).toBe("leave");
    expect(leaveOutcome("subleader", 5)).toBe("leave");
    expect(leaveOutcome("leader", 1)).toBe("delete_team");
    expect(leaveOutcome("leader", 2)).toBe("transfer_first");
  });
});

describe("rankCandidates", () => {
  it("orders by reps only; equal reps are tied and listed by name, then id", () => {
    const ranked = rankCandidates([
      candidate("d", 100, { name: "Zoe", date: "2026-10-01" }),
      candidate("a", 100, { name: "Ana", date: "2026-11-20" }),
      candidate("b", 120),
      candidate("c", 100, { name: "Ana" }),
    ]);
    // The date and anything else play no part: Ana (a), Ana (c) and Zoe (d) all share the place.
    expect(order(ranked)).toEqual(["b:1", "a:2", "c:2", "d:2"]);
  });

  it("shares a rank when reps are equal and skips the next (1, 1, 3)", () => {
    const ranked = rankCandidates([candidate("a", 100), candidate("b", 100), candidate("c", 90)]);
    expect(order(ranked)).toEqual(["a:1", "b:1", "c:3"]);
  });

  it("is deterministic regardless of input order", () => {
    const list = [candidate("a", 100), candidate("b", 100), candidate("c", 100, { name: "A" })];
    expect(rankCandidates(list)).toEqual(rankCandidates([...list].reverse()));
  });

  it("compares by name and then ids so sorting is stable", () => {
    expect(compareCandidates(candidate("a", 1), candidate("a", 1))).toBe(0);
    expect(compareCandidates(candidate("a", 1, { name: "alvaro" }), candidate("b", 1, { name: "Álvaro" }))).toBeLessThan(0);
    expect(compareCandidates(candidate("b", 1), candidate("a", 1, { name: "B" }))).toBeGreaterThan(0);
  });

  it("skips ranks after a tie of three", () => {
    const ranked = rankCandidates([candidate("a", 100), candidate("b", 100), candidate("c", 100), candidate("d", 99)]);
    expect(order(ranked)).toEqual(["a:1", "b:1", "c:1", "d:4"]);
  });
});

describe("buildTeamRanking", () => {
  const all = [
    candidate("ana", 150, { name: "Ana", sex: "female" }),
    candidate("ana", 170, { name: "Ana", sex: "female", categoryId: "plata", date: "2026-11-10" }),
    candidate("ana", 180, { name: "Ana", sex: "female", categoryId: "plata", date: "2026-11-12", complete: false }),
    candidate("bob", 160, { name: "Bob" }),
    candidate("bob", 140, { name: "Bob", type: "competition", date: "2026-10-01" }),
    candidate("cy", 90, { name: "Cy", sex: null }),
  ];
  const filters = (overrides: Partial<RankingFilters>): RankingFilters => ({ ...DEFAULT_RANKING_FILTERS, ...overrides });

  it("takes each member's best complete session and ignores incomplete ones", () => {
    const ranked = buildTeamRanking(all);
    expect(order(ranked)).toEqual(["ana:1", "bob:2", "cy:3"]);
    expect(ranked[0].totalReps).toBe(170);
  });

  it("filters by category before choosing the best", () => {
    expect(order(buildTeamRanking(all, filters({ categoryId: "bronce" })))).toEqual(["bob:1", "ana:2", "cy:3"]);
    expect(order(buildTeamRanking(all, filters({ categoryId: "oro" })))).toEqual([]);
  });

  it("filters by sex and leaves out members without a sex", () => {
    expect(order(buildTeamRanking(all, filters({ sex: "female" })))).toEqual(["ana:1"]);
    expect(order(buildTeamRanking(all, filters({ sex: "male" })))).toEqual(["bob:1"]);
  });

  it("filters by session type", () => {
    const ranked = buildTeamRanking(all, filters({ type: "competition" }));
    expect(order(ranked)).toEqual(["bob:1"]);
    expect(ranked[0].totalReps).toBe(140);
  });

  it("ties members on equal reps even when their sessions differ in everything else", () => {
    const ranked = buildTeamRanking([
      candidate("a", 100, { date: "2026-11-20", categoryId: "oro" }),
      candidate("b", 100, { date: "2026-10-01" }),
    ]);
    expect(order(ranked)).toEqual(["a:1", "b:1"]);
  });

  it("picks a member's best among equal totals by the earliest date, then id, whatever the input order", () => {
    const sessions = [
      candidate("a", 100, { date: "2026-11-20", sessionId: "s-late" }),
      candidate("a", 100, { date: "2026-11-02", sessionId: "s-b" }),
      candidate("a", 100, { date: "2026-11-02", sessionId: "s-a" }),
    ];
    for (const list of [sessions, [...sessions].reverse(), [sessions[1], sessions[2], sessions[0]]]) {
      expect(buildTeamRanking(list)[0].sessionId).toBe("s-a");
    }
  });

  it("returns nothing for no candidates", () => {
    expect(buildTeamRanking([])).toEqual([]);
  });

  it("leaves out a member whose sessions are all incomplete", () => {
    expect(order(buildTeamRanking([candidate("a", 100), candidate("ghost", 400, { complete: false })]))).toEqual(["a:1"]);
  });

  it("combines category, sex and type filters", () => {
    const list = [
      candidate("ana", 150, { sex: "female", categoryId: "plata", type: "competition" }),
      candidate("ana", 190, { sex: "female", categoryId: "plata", type: "training", date: "2026-11-02" }),
      candidate("bea", 140, { sex: "female", categoryId: "plata", type: "competition" }),
      candidate("bob", 160, { sex: "male", categoryId: "plata", type: "competition" }),
    ];
    const ranked = buildTeamRanking(list, { categoryId: "plata", sex: "female", type: "competition" });
    expect(order(ranked)).toEqual(["ana:1", "bea:2"]);
    expect(ranked[0].totalReps).toBe(150);
  });
});

describe("reduceToGroupBests", () => {
  it("keeps the best per member, category and type without changing any filtered ranking", () => {
    const list = [
      candidate("a", 100, { sex: "female" }),
      candidate("a", 120, { sex: "female", date: "2026-11-05" }),
      // Same total on two dates: the earliest wins in the reduced list and in the full one.
      candidate("a", 130, { sex: "female", type: "competition", date: "2026-11-09", sessionId: "a-9" }),
      candidate("a", 130, { sex: "female", type: "competition", date: "2026-11-06", sessionId: "a-6" }),
      candidate("a", 110, { sex: "female", categoryId: "oro", date: "2026-11-07" }),
      candidate("b", 99, { complete: false }),
      candidate("b", 90),
      candidate("c", 120, { sex: null }),
      candidate("d", 120, { date: "2026-11-01", categoryId: "plata", sessionId: "d-2" }),
      candidate("d", 120, { date: "2026-11-01", categoryId: "bronce", sessionId: "d-1" }),
    ];
    const reduced = reduceToGroupBests(list);
    expect(reduced.length).toBeLessThan(list.length);
    for (const categoryId of ["all", "bronce", "plata", "oro"] as const) {
      for (const sex of ["all", "male", "female"] as const) {
        for (const type of ["all", "training", "competition"] as const) {
          const f = { categoryId, sex, type };
          expect(buildTeamRanking(reduced, f)).toEqual(buildTeamRanking(list, f));
          expect(buildTeamRanking([...reduced].reverse(), f)).toEqual(buildTeamRanking([...list].reverse(), f));
        }
      }
    }
  });
});

describe("rankAttendees", () => {
  const attendees = [
    candidate("a", 80, { sex: "female", categoryId: "plata" }),
    candidate("b", 95),
    candidate("c", 120, { complete: false }),
    candidate("d", 95, { sex: "female", categoryId: "oro", name: "Aaa" }),
    candidate("e", 70, { sex: null, complete: false }),
  ];

  it("ranks complete sessions with ties and lists incomplete ones apart", () => {
    const { ranked, unranked } = rankAttendees(attendees);
    expect(order(ranked)).toEqual(["d:1", "b:1", "a:3"]);
    expect(unranked.map((u) => u.userId)).toEqual(["c", "e"]);
  });

  it("filters by category and sex, recomputing positions inside the filtered list", () => {
    const female = rankAttendees(attendees, { categoryId: "all", sex: "female" });
    expect(order(female.ranked)).toEqual(["d:1", "a:2"]);
    expect(female.unranked).toEqual([]);

    const plata = rankAttendees(attendees, { categoryId: "plata", sex: "all" });
    expect(order(plata.ranked)).toEqual(["a:1"]);

    const none = rankAttendees(attendees, { categoryId: "oro", sex: "male" });
    expect(none).toEqual({ ranked: [], unranked: [] });
  });

  it("filters the unranked ones too, and a sex filter drops people without a sex", () => {
    const male = rankAttendees(attendees, { categoryId: "all", sex: "male" });
    expect(male.unranked.map((u) => u.userId)).toEqual(["c"]);
    expect(order(male.ranked)).toEqual(["b:1"]);
  });
});
