import { daysBetween } from "./dates";
import type { CategoryId, Session } from "./types";

export type RangeId = "all" | "1y" | "6m" | "3m" | "1m";

export const RANGES: readonly {
  id: RangeId;
  label: string;
  days: number | null;
}[] = [
  { id: "all", label: "Todo el historial", days: null },
  { id: "1y", label: "Último año", days: 365 },
  { id: "6m", label: "Últimos 6 meses", days: 182 },
  { id: "3m", label: "Últimos 3 meses", days: 91 },
  { id: "1m", label: "Último mes", days: 30 },
];

export const DEFAULT_RANGE: RangeId = "3m";

/** Oldest first. Stable: sessions on the same day keep their stored order. */
export function sortChronological(sessions: readonly Session[]): Session[] {
  return [...sessions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Incomplete sessions are saved but never compared or charted (RF-12). */
export function comparableSessions(sessions: readonly Session[]): Session[] {
  return sortChronological(sessions).filter((s) => s.complete);
}

export function filterByRange(
  sessions: readonly Session[],
  range: RangeId,
  today: string,
): Session[] {
  const days = RANGES.find((r) => r.id === range)?.days ?? null;
  if (days === null) return [...sessions];
  return sessions.filter((s) => daysBetween(s.date, today) <= days);
}

export function filterByCategory(
  sessions: readonly Session[],
  category: CategoryId | "all",
): Session[] {
  return category === "all"
    ? [...sessions]
    : sessions.filter((s) => s.categoryId === category);
}

/**
 * Total delta of every comparable session against the previous comparable
 * session of the SAME category. `null` when there is nothing to compare with
 * (first session of that category, or the session is incomplete).
 */
export function totalDeltas(sessions: readonly Session[]): Map<string, number | null> {
  const lastByCategory = new Map<CategoryId, Session>();
  const deltas = new Map<string, number | null>();
  for (const session of sortChronological(sessions)) {
    if (!session.complete) {
      deltas.set(session.id, null);
      continue;
    }
    const prev = lastByCategory.get(session.categoryId);
    deltas.set(session.id, prev ? session.totalReps - prev.totalReps : null);
    lastByCategory.set(session.categoryId, session);
  }
  return deltas;
}

/** Same as totalDeltas but for one exercise. */
export function exerciseDeltas(
  sessions: readonly Session[],
  exerciseId: string,
): Map<string, number | null> {
  const deltas = new Map<string, number | null>();
  let prev: number | null = null;
  for (const session of comparableSessions(sessions)) {
    const reps = session.results.find((r) => r.exerciseId === exerciseId)?.reps;
    if (reps === undefined || reps === null) continue;
    deltas.set(session.id, prev === null ? null : reps - prev);
    prev = reps;
  }
  return deltas;
}

export interface PersonalBests {
  totalByCategory: Partial<Record<CategoryId, number>>;
  byExercise: Record<string, number>;
}

export function personalBests(sessions: readonly Session[]): PersonalBests {
  const bests: PersonalBests = { totalByCategory: {}, byExercise: {} };
  for (const session of sessions) {
    if (!session.complete) continue;
    const current = bests.totalByCategory[session.categoryId];
    if (current === undefined || session.totalReps > current) {
      bests.totalByCategory[session.categoryId] = session.totalReps;
    }
    for (const result of session.results) {
      if (result.reps === null) continue;
      const best = bests.byExercise[result.exerciseId];
      if (best === undefined || result.reps > best) {
        bests.byExercise[result.exerciseId] = result.reps;
      }
    }
  }
  return bests;
}

export interface ExercisePoint {
  session: Session;
  reps: number;
}

/** Reps of one exercise per comparable session, oldest first. */
export function exerciseSeries(
  sessions: readonly Session[],
  exerciseId: string,
): ExercisePoint[] {
  const points: ExercisePoint[] = [];
  for (const session of comparableSessions(sessions)) {
    const reps = session.results.find((r) => r.exerciseId === exerciseId)?.reps;
    if (reps !== undefined && reps !== null) points.push({ session, reps });
  }
  return points;
}

export type DeltaTone = "positive" | "negative" | "neutral";

export function deltaTone(delta: number | null): DeltaTone {
  if (delta === null || delta === 0) return "neutral";
  return delta > 0 ? "positive" : "negative";
}

/** "+8", "-3", "0". */
export function formatSigned(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta);
}
