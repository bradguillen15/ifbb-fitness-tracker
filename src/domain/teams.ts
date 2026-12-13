import type { CategoryId, Sex, SessionType } from "./types";

export const TEAM_ROLES = ["leader", "subleader", "member"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

/** The roles the leader can give or take back; leadership only moves by a transfer. */
export const ASSIGNABLE_ROLES = ["subleader", "member"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

/** Leader first, then sub-leaders, then members: the order of the members list. */
export const ROLE_ORDER: Record<TeamRole, number> = { leader: 0, subleader: 1, member: 2 };

/**
 * Who runs the team day to day: invite, see and cancel pending invitations, create and delete team
 * sessions. The leader and the sub-leaders; a plain member only takes part.
 */
export function canManageTeam(role: TeamRole): boolean {
  return role === "leader" || role === "subleader";
}

/**
 * The leader removes anyone but themselves (there is only one leader, so removing a leader is
 * removing themselves); a sub-leader removes plain members only; a member removes nobody.
 */
export function canRemoveMember(actor: TeamRole, target: TeamRole): boolean {
  if (actor === "leader") return target !== "leader";
  if (actor === "subleader") return target === "member";
  return false;
}

/** Only the leader appoints a plain member as sub-leader or dismisses one (who stays as a member). */
export function canSetRole(actor: TeamRole, target: TeamRole, next: AssignableRole): boolean {
  return actor === "leader" && target !== "leader" && target !== next;
}

/** Only the leader hands over the leadership, to a member or to a sub-leader. */
export function canTransferLeadership(actor: TeamRole, target: TeamRole): boolean {
  return actor === "leader" && target !== "leader";
}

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

/**
 * A session may be linked to a team session on the same date. A team is a mixed group, so the
 * category is not compared: members of different categories attend the same team session.
 */
export function canLinkSession(session: { date: string }, teamSession: { date: string }): boolean {
  return session.date === teamSession.date;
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
  /** Only complete sessions are ranked (RF-12). */
  complete: boolean;
}

/** A candidate with its place: equal reps share a rank and the next one skips (1, 1, 3). */
export type Ranked<T extends RankCandidate = RankCandidate> = T & { rank: number };
export type RankedEntry = Ranked;

/**
 * Display order: more reps first. Equal reps are tied, so only the listing order is decided,
 * by name and then ids; it never changes anybody's rank.
 */
export function compareCandidates(a: RankCandidate, b: RankCandidate): number {
  if (a.totalReps !== b.totalReps) return b.totalReps - a.totalReps;
  return NAME_COLLATOR.compare(a.name, b.name) || compareStrings(a.userId, b.userId) || compareStrings(a.sessionId, b.sessionId);
}

/** Accents and case do not reorder names ("Álvaro" sorts with "Alvaro"). */
const NAME_COLLATOR = new Intl.Collator("es", { sensitivity: "base" });

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Which of one member's sessions represents them: the most reps, and among equal totals the
 * earliest date, then the lowest id, so the choice never depends on the order of the input.
 */
function compareBest(a: RankCandidate, b: RankCandidate): number {
  if (a.totalReps !== b.totalReps) return b.totalReps - a.totalReps;
  return compareStrings(a.date, b.date) || compareStrings(a.sessionId, b.sessionId);
}

/** Orders candidates best first and assigns competition ranks: only the reps decide the position. */
export function rankCandidates<T extends RankCandidate>(candidates: readonly T[]): Ranked<T>[] {
  const out: Ranked<T>[] = [];
  for (const [index, entry] of [...candidates].sort(compareCandidates).entries()) {
    const previous = out[index - 1];
    out.push({ ...entry, rank: previous && previous.totalReps === entry.totalReps ? previous.rank : index + 1 });
  }
  return out;
}

export interface SessionRankingFilters {
  categoryId: CategoryId | "all";
  sex: Sex | "all";
}

export interface RankingFilters extends SessionRankingFilters {
  /** `competition` ranks official-style sessions only; `all` includes training. */
  type: SessionType | "all";
}

export const DEFAULT_SESSION_RANKING_FILTERS: SessionRankingFilters = { categoryId: "all", sex: "all" };
export const DEFAULT_RANKING_FILTERS: RankingFilters = { ...DEFAULT_SESSION_RANKING_FILTERS, type: "all" };

/** A sex filter drops people whose profile has no sex yet. */
function matchesFilters(c: RankCandidate, filters: SessionRankingFilters): boolean {
  if (filters.categoryId !== "all" && c.categoryId !== filters.categoryId) return false;
  if (filters.sex !== "all" && c.sex !== filters.sex) return false;
  return true;
}

/**
 * Overall team ranking. Incomplete sessions never count. Each member contributes only their
 * best session among those that pass the filters, then members are ranked.
 */
export function buildTeamRanking(
  candidates: readonly RankCandidate[],
  filters: RankingFilters = DEFAULT_RANKING_FILTERS,
): RankedEntry[] {
  const best = new Map<string, RankCandidate>();
  for (const c of candidates) {
    if (!c.complete || !matchesFilters(c, filters)) continue;
    if (filters.type !== "all" && c.type !== filters.type) continue;
    const current = best.get(c.userId);
    if (!current || compareBest(c, current) < 0) best.set(c.userId, c);
  }
  return rankCandidates([...best.values()]);
}

/**
 * Keeps one candidate per (member, category, type): the best one. Every filter combination of
 * `buildTeamRanking` gives the same answer on the reduced list (sex is a trait of the member, so it
 * never splits a group), so the server can send far fewer rows.
 */
export function reduceToGroupBests(candidates: readonly RankCandidate[]): RankCandidate[] {
  const best = new Map<string, RankCandidate>();
  for (const c of candidates) {
    if (!c.complete) continue;
    const key = `${c.userId}|${c.categoryId}|${c.type}`;
    const current = best.get(key);
    if (!current || compareBest(c, current) < 0) best.set(key, c);
  }
  return [...best.values()];
}

/**
 * Ranking of one team session: every attendee that passes the filters appears, but only complete
 * sessions get a rank (recomputed inside the filtered list). Incomplete ones follow, rank-less.
 */
export function rankAttendees<T extends RankCandidate>(
  attendees: readonly T[],
  filters: SessionRankingFilters = DEFAULT_SESSION_RANKING_FILTERS,
): { ranked: Ranked<T>[]; unranked: T[] } {
  const shown = attendees.filter((a) => matchesFilters(a, filters));
  return {
    ranked: rankCandidates(shown.filter((a) => a.complete)),
    unranked: shown.filter((a) => !a.complete).sort(compareCandidates),
  };
}
