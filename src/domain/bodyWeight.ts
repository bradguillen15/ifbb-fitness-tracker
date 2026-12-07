import { MAX_BODY_WEIGHT_KG, MIN_BODY_WEIGHT_KG } from "./limits";
import type { BodyWeightEntry } from "./types";

/** Parses a kg input ("72,5" or "72.5") into a value with one decimal, or null when out of range. */
export function parseBodyWeightKg(raw: string): number | null {
  const n = Number(raw.trim().replace(",", "."));
  if (!raw.trim() || !Number.isFinite(n)) return null;
  if (n < MIN_BODY_WEIGHT_KG || n > MAX_BODY_WEIGHT_KG) return null;
  return Math.round(n * 10) / 10;
}

/** Oldest first, as the profile stores them. */
export function sortWeightsAsc(entries: readonly BodyWeightEntry[]): BodyWeightEntry[] {
  return [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Newest first, as the list shows them. */
export function sortWeightsDesc(entries: readonly BodyWeightEntry[]): BodyWeightEntry[] {
  return sortWeightsAsc(entries).reverse();
}

/** Adds an entry; an existing entry on the same date is replaced (one weight per day). */
export function upsertWeight(entries: readonly BodyWeightEntry[], entry: BodyWeightEntry): BodyWeightEntry[] {
  return sortWeightsAsc([...entries.filter((w) => w.date !== entry.date), entry]);
}

/** Edits the entry on `date`: it may move to another date, replacing any entry already there. */
export function editWeight(
  entries: readonly BodyWeightEntry[],
  date: string,
  next: BodyWeightEntry,
): BodyWeightEntry[] {
  return upsertWeight(
    entries.filter((w) => w.date !== date),
    next,
  );
}

export function removeWeight(entries: readonly BodyWeightEntry[], date: string): BodyWeightEntry[] {
  return entries.filter((w) => w.date !== date);
}
