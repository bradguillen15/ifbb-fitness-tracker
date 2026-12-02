import { catalog } from "@/data/catalog";
import { createSession } from "@/domain/session";
import { getCategory } from "@/domain/catalog";
import type { CategoryId, Session } from "@/domain/types";

export function makeSession(
  id: string,
  date: string,
  categoryId: CategoryId,
  reps: (number | null)[],
  overrides: Partial<Session> = {},
): Session {
  const category = getCategory(catalog, categoryId)!;
  return {
    ...createSession({
      id,
      date,
      category,
      type: "training",
      sex: "male",
      bodyWeightHistory: [],
      reps,
      notes: "",
    }),
    ...overrides,
  };
}

/** Six stations that add up to `total` (remainder goes to the first). */
export function repsFor(total: number): number[] {
  const base = Math.floor(total / 6);
  const reps = Array(6).fill(base);
  reps[0] += total - base * 6;
  return reps;
}
