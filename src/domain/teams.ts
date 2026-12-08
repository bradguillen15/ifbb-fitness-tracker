import type { CategoryId, Sex, SessionType } from "./types";

export const TEAM_ROLES = ["leader", "member"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

/** A team is labelled for one sex or for both. The label never restricts membership. */
export const TEAM_SEXES = ["male", "female", "mixed"] as const;
export type TeamSex = (typeof TEAM_SEXES)[number];

/**
 * Life of an in-app invitation. Only `pending` can still be answered; the other three are final
 * until the leader invites the same person again (which reopens it as `pending`). Invitations
 * never expire.
 */
export const INVITATION_STATUSES = ["pending", "accepted", "declined", "cancelled"] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export function isInvitationOpen(status: InvitationStatus): boolean {
  return status === "pending";
}

/** A session may be linked to a team session only on the same date and in the same category. */
export function canLinkSession(
  session: { date: string; categoryId: CategoryId },
  teamSession: { date: string; categoryId: CategoryId },
): boolean {
  return session.date === teamSession.date && session.categoryId === teamSession.categoryId;
}

/** What the leader has to do before leaving: nothing for a member or a sole member. */
export type LeaveOutcome = "leave" | "delete_team" | "transfer_first";

export function leaveOutcome(role: TeamRole, memberCount: number): LeaveOutcome {
  if (role !== "leader") return "leave";
  return memberCount <= 1 ? "delete_team" : "transfer_first";
}

/** One session of one member, with what the ranking needs to order it. */
export interface RankCandidate {
  userId: string;
  name: string;
  /** Null while the member has not completed the profile. */
  sex: Sex | null;
  sessionId: string;
  /** ISO date. */
  date: string;
  categoryId: CategoryId;
  type: SessionType;
  totalReps: number;
  /** Reps at the category tie-break exercise (0 when not recorded). */
  tiebreakReps: number;
  /** Only complete sessions are ranked (RF-12). */
  complete: boolean;
}

export interface RankedEntry extends RankCandidate {
  /** Competition ranking: equal entries share a rank and the next rank skips (1, 1, 3). */
  rank: number;
}

/** Best first: more reps, then more tie-break reps, then the earlier date. Ids make it deterministic. */
export function compareCandidates(a: RankCandidate, b: RankCandidate): number {
  if (a.totalReps !== b.totalReps) return b.totalReps - a.totalReps;
  if (a.tiebreakReps !== b.tiebreakReps) return b.tiebreakReps - a.tiebreakReps;
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.sessionId < b.sessionId ? -1 : a.sessionId > b.sessionId ? 1 : 0;
}

/** Entries are tied only when reps, tie-break reps and date are all equal. */
function sameScore(a: RankCandidate, b: RankCandidate): boolean {
  return a.totalReps === b.totalReps && a.tiebreakReps === b.tiebreakReps && a.date === b.date;
}

/** Orders candidates best first and assigns competition ranks. */
export function rankCandidates(candidates: readonly RankCandidate[]): RankedEntry[] {
  const out: RankedEntry[] = [];
  for (const [index, entry] of [...candidates].sort(compareCandidates).entries()) {
    const previous = out[index - 1];
    out.push({ ...entry, rank: previous && sameScore(previous, entry) ? previous.rank : index + 1 });
  }
  return out;
}

export interface RankingFilters {
  categoryId: CategoryId | "all";
  sex: Sex | "all";
  /** `competition` ranks official-style sessions only; `all` includes training. */
  type: SessionType | "all";
}

export const DEFAULT_RANKING_FILTERS: RankingFilters = { categoryId: "all", sex: "all", type: "all" };

/** The ranking opens filtered by the team's own labels: its category and sex, when it has them. */
export function defaultRankingFilters(team: { categoryId: CategoryId | null; sex: TeamSex }): RankingFilters {
  return {
    categoryId: team.categoryId ?? "all",
    sex: team.sex === "mixed" ? "all" : team.sex,
    type: "all",
  };
}

/**
 * Overall team ranking. Incomplete sessions never count. Each member contributes only their
 * best session among those that pass the filters, then members are ranked. A sex filter drops
 * members whose profile has no sex yet.
 */
export function buildTeamRanking(
  candidates: readonly RankCandidate[],
  filters: RankingFilters = DEFAULT_RANKING_FILTERS,
): RankedEntry[] {
  const best = new Map<string, RankCandidate>();
  for (const c of candidates) {
    if (!c.complete) continue;
    if (filters.categoryId !== "all" && c.categoryId !== filters.categoryId) continue;
    if (filters.type !== "all" && c.type !== filters.type) continue;
    if (filters.sex !== "all" && c.sex !== filters.sex) continue;
    const current = best.get(c.userId);
    if (!current || compareCandidates(c, current) < 0) best.set(c.userId, c);
  }
  return rankCandidates([...best.values()]);
}

/**
 * Keeps one candidate per (member, category, type): the best one. Every filter combination of
 * `buildTeamRanking` gives the same answer on the reduced list, so the server can send far fewer rows.
 */
export function reduceToGroupBests(candidates: readonly RankCandidate[]): RankCandidate[] {
  const best = new Map<string, RankCandidate>();
  for (const c of candidates) {
    if (!c.complete) continue;
    const key = `${c.userId}|${c.categoryId}|${c.type}`;
    const current = best.get(key);
    if (!current || compareCandidates(c, current) < 0) best.set(key, c);
  }
  return [...best.values()];
}

/**
 * Ranking of one team session: every attendee appears, but only complete sessions get a rank.
 * Incomplete ones follow the ranked entries (rank `null`), best total first.
 */
export function rankAttendees(
  attendees: readonly RankCandidate[],
): { ranked: RankedEntry[]; unranked: RankCandidate[] } {
  return {
    ranked: rankCandidates(attendees.filter((a) => a.complete)),
    unranked: attendees.filter((a) => !a.complete).sort(compareCandidates),
  };
}
