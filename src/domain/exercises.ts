import { MAX_WEIGHT_KG } from "./limits";

/**
 * Parses a weight typed by an admin. Empty means body weight (`null`); `undefined`
 * means the text is not a valid weight. Accepts a decimal comma.
 */
export function parseExerciseWeight(raw: string): number | null | undefined {
  if (!raw.trim()) return null;
  const n = Number(raw.trim().replace(",", "."));
  if (!Number.isFinite(n) || n <= 0 || n > MAX_WEIGHT_KG) return undefined;
  return Math.round(n * 100) / 100;
}

/** Moves the item at `index` one place up (-1) or down (+1); out-of-range moves return the same order. */
export function moveItem<T>(items: readonly T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  const next = [...items];
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** True when `ids` has no duplicates and contains exactly the members of `expected`. */
export function isPermutationOf(ids: readonly string[], expected: readonly string[]): boolean {
  if (ids.length !== expected.length || new Set(ids).size !== ids.length) return false;
  const wanted = new Set(expected);
  return ids.every((id) => wanted.has(id));
}
