import { describe, expect, it } from "vitest";
import {
  buildTeamRanking,
  canLinkSession,
  compareCandidates,
  defaultRankingFilters,
  inviteStatus,
  leaveOutcome,
  rankAttendees,
  rankCandidates,
  reduceToGroupBests,
  type RankCandidate,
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
    tiebreakReps: 0,
    complete: true,
    ...overrides,
  };
}

const order = (entries: { userId: string; rank: number }[]) => entries.map((e) => `${e.userId}:${e.rank}`);

describe("inviteStatus", () => {
  it("is active until it expires or is revoked", () => {
    expect(inviteStatus({ expiresAt: null, revokedAt: null }, 100)).toBe("active");
    expect(inviteStatus({ expiresAt: 101, revokedAt: null }, 100)).toBe("active");
    expect(inviteStatus({ expiresAt: 100, revokedAt: null }, 100)).toBe("expired");
    expect(inviteStatus({ expiresAt: 500, revokedAt: 50 }, 100)).toBe("revoked");
  });
});

describe("canLinkSession", () => {
  it("needs the same date and category", () => {
    const team = { date: "2026-11-01", categoryId: "plata" as const };
    expect(canLinkSession({ date: "2026-11-01", categoryId: "plata" }, team)).toBe(true);
    expect(canLinkSession({ date: "2026-11-02", categoryId: "plata" }, team)).toBe(false);
    expect(canLinkSession({ date: "2026-11-01", categoryId: "oro" }, team)).toBe(false);
  });
});

describe("leaveOutcome", () => {
  it("makes the leader transfer first, unless alone", () => {
    expect(leaveOutcome("member", 5)).toBe("leave");
    expect(leaveOutcome("leader", 1)).toBe("delete_team");
    expect(leaveOutcome("leader", 2)).toBe("transfer_first");
  });
});

describe("rankCandidates", () => {
  it("orders by reps, then tie-break reps, then the earlier date", () => {
    const ranked = rankCandidates([
      candidate("a", 100),
      candidate("b", 120),
      candidate("c", 100, { tiebreakReps: 20 }),
      candidate("d", 100, { date: "2026-10-01" }),
    ]);
    expect(order(ranked)).toEqual(["b:1", "c:2", "d:3", "a:4"]);
  });

  it("shares a rank only when reps, tie-break and date are all equal, and skips the next", () => {
    const ranked = rankCandidates([candidate("a", 100), candidate("b", 100), candidate("c", 90)]);
    expect(order(ranked)).toEqual(["a:1", "b:1", "c:3"]);
  });

  it("is deterministic regardless of input order", () => {
    const list = [candidate("a", 100), candidate("b", 100)];
    expect(rankCandidates(list)).toEqual(rankCandidates([...list].reverse()));
  });

  it("compares by id last so sorting is stable", () => {
    expect(compareCandidates(candidate("a", 1), candidate("a", 1))).toBe(0);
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

  it("takes each member's best complete session and ignores incomplete ones", () => {
    const ranked = buildTeamRanking(all);
    expect(order(ranked)).toEqual(["ana:1", "bob:2", "cy:3"]);
    expect(ranked[0].totalReps).toBe(170);
  });

  it("filters by category before choosing the best", () => {
    expect(order(buildTeamRanking(all, { categoryId: "bronce", sex: "all", type: "all" }))).toEqual([
      "bob:1",
      "ana:2",
      "cy:3",
    ]);
    expect(order(buildTeamRanking(all, { categoryId: "oro", sex: "all", type: "all" }))).toEqual([]);
  });

  it("filters by sex and leaves out members without a sex", () => {
    expect(order(buildTeamRanking(all, { categoryId: "all", sex: "female", type: "all" }))).toEqual(["ana:1"]);
    expect(order(buildTeamRanking(all, { categoryId: "all", sex: "male", type: "all" }))).toEqual(["bob:1"]);
  });

  it("filters by session type", () => {
    const ranked = buildTeamRanking(all, { categoryId: "all", sex: "all", type: "competition" });
    expect(order(ranked)).toEqual(["bob:1"]);
    expect(ranked[0].totalReps).toBe(140);
  });

  it("breaks ties between members with the tie-break exercise", () => {
    const ranked = buildTeamRanking([
      candidate("a", 100, { tiebreakReps: 10 }),
      candidate("b", 100, { tiebreakReps: 25 }),
    ]);
    expect(order(ranked)).toEqual(["b:1", "a:2"]);
  });

  it("returns nothing for no candidates", () => {
    expect(buildTeamRanking([])).toEqual([]);
  });
});

describe("reduceToGroupBests", () => {
  it("keeps the best per member, category and type without changing any filtered ranking", () => {
    const list = [
      candidate("a", 100),
      candidate("a", 120, { date: "2026-11-05" }),
      candidate("a", 130, { type: "competition", date: "2026-11-06" }),
      candidate("a", 110, { categoryId: "oro", date: "2026-11-07" }),
      candidate("b", 99, { complete: false }),
      candidate("b", 90),
    ];
    const reduced = reduceToGroupBests(list);
    expect(reduced).toHaveLength(4);
    for (const categoryId of ["all", "bronce", "oro"] as const) {
      for (const type of ["all", "training", "competition"] as const) {
        const filters = { categoryId, sex: "all" as const, type };
        expect(buildTeamRanking(reduced, filters)).toEqual(buildTeamRanking(list, filters));
      }
    }
  });
});

describe("rankAttendees", () => {
  it("ranks complete sessions and lists incomplete ones apart", () => {
    const { ranked, unranked } = rankAttendees([
      candidate("a", 80),
      candidate("b", 95),
      candidate("c", 120, { complete: false }),
    ]);
    expect(order(ranked)).toEqual(["b:1", "a:2"]);
    expect(unranked.map((u) => u.userId)).toEqual(["c"]);
  });
});

describe("ranking edge cases", () => {
  it("skips ranks after a tie of three and keeps ties stable", () => {
    const ranked = rankCandidates([
      candidate("a", 100),
      candidate("b", 100),
      candidate("c", 100),
      candidate("d", 99),
    ]);
    expect(order(ranked)).toEqual(["a:1", "b:1", "c:1", "d:4"]);
  });

  it("separates equal reps and tie-break reps by the earlier date", () => {
    const ranked = rankCandidates([
      candidate("late", 100, { date: "2026-11-20", tiebreakReps: 5 }),
      candidate("early", 100, { date: "2026-11-02", tiebreakReps: 5 }),
    ]);
    expect(order(ranked)).toEqual(["early:1", "late:2"]);
  });

  it("leaves out a member whose sessions are all incomplete", () => {
    const ranked = buildTeamRanking([
      candidate("a", 100),
      candidate("ghost", 400, { complete: false }),
    ]);
    expect(order(ranked)).toEqual(["a:1"]);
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

  it("opens with the team's own category and sex as filters", () => {
    expect(defaultRankingFilters({ categoryId: null, sex: "mixed" })).toEqual({
      categoryId: "all",
      sex: "all",
      type: "all",
    });
    expect(defaultRankingFilters({ categoryId: "oro", sex: "female" })).toEqual({
      categoryId: "oro",
      sex: "female",
      type: "all",
    });
  });
});
