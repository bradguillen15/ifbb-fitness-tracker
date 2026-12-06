import { buildResults } from "./catalog";
import type {
  BodyWeightEntry,
  CatalogCategory,
  Session,
  SessionResult,
  SessionType,
  Sex,
} from "./types";

export function summarizeResults(results: readonly SessionResult[]): {
  totalReps: number;
  complete: boolean;
} {
  return {
    totalReps: results.reduce((sum, r) => sum + (r.reps ?? 0), 0),
    complete: results.length > 0 && results.every((r) => r.reps !== null),
  };
}

/** Latest recorded body weight on or before `date`, or `null` when none applies. */
export function bodyWeightAt(
  history: readonly BodyWeightEntry[],
  date: string,
): number | null {
  let best: BodyWeightEntry | null = null;
  for (const entry of history) {
    if (entry.date <= date && (best === null || entry.date >= best.date)) {
      best = entry;
    }
  }
  return best ? best.kg : null;
}

/**
 * Canonical form of a session before it is stored, shared by every repository:
 * totals are recomputed from the results (never trusted from the client) and a
 * missing body weight is filled from `bodyWeights`. Pass an empty history to
 * keep the body weight as is, e.g. when updating an existing session.
 */
export function normalizeSession(
  session: Session,
  bodyWeights: readonly BodyWeightEntry[],
): Session {
  const { totalReps, complete } = summarizeResults(session.results);
  return {
    ...session,
    totalReps,
    complete,
    bodyWeightKg: session.bodyWeightKg ?? bodyWeightAt(bodyWeights, session.date),
  };
}

export interface NewSessionInput {
  id: string;
  date: string;
  category: CatalogCategory;
  type: SessionType;
  sex: Sex;
  bodyWeightHistory: readonly BodyWeightEntry[];
  reps: readonly (number | null)[];
  notes: string;
}

export function createSession(input: NewSessionInput): Session {
  const results = buildResults(input.category, input.sex, input.reps);
  const { totalReps, complete } = summarizeResults(results);
  return {
    id: input.id,
    date: input.date,
    categoryId: input.category.id,
    type: input.type,
    bodyWeightKg: bodyWeightAt(input.bodyWeightHistory, input.date),
    results,
    totalReps,
    complete,
    notes: input.notes.trim(),
  };
}

/** Apply new reps/date/type/notes to an existing session while keeping its snapshots. */
export function updateSessionFields(
  session: Session,
  changes: {
    date: string;
    type: SessionType;
    reps: readonly (number | null)[];
    notes: string;
    bodyWeightHistory: readonly BodyWeightEntry[];
  },
): Session {
  const results = session.results.map((r, i) => ({
    ...r,
    reps: changes.reps[i] ?? null,
  }));
  const { totalReps, complete } = summarizeResults(results);
  return {
    ...session,
    date: changes.date,
    type: changes.type,
    results,
    totalReps,
    complete,
    notes: changes.notes.trim(),
    bodyWeightKg:
      changes.date === session.date
        ? session.bodyWeightKg
        : bodyWeightAt(changes.bodyWeightHistory, changes.date),
  };
}
