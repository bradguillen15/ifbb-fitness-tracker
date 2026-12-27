import { formatNumber } from "./dates";
import type { Locale } from "./locale";
import type {
  Catalog,
  CatalogCategory,
  CatalogExercise,
  CategoryId,
  Sex,
  SessionResult,
} from "./types";

export const CATEGORY_IDS = ["bronce", "plata", "oro"] as const satisfies readonly CategoryId[];

/** CSS variables, so each theme supplies its own legible tone (see globals.css). */
export const CATEGORY_COLORS: Record<CategoryId, string> = {
  bronce: "var(--bronce)",
  plata: "var(--plata)",
  oro: "var(--oro)",
};

export function getCategory(
  catalog: Catalog,
  id: CategoryId,
): CatalogCategory | undefined {
  return catalog.categories.find((c) => c.id === id);
}

/** Whether both versions of a category list the same exercises in the same order. */
export function sameExercises(a: CatalogCategory, b: CatalogCategory): boolean {
  return a.exercises.length === b.exercises.length && a.exercises.every((e, i) => e.id === b.exercises[i].id);
}

export function findExercise(
  catalog: Catalog,
  exerciseId: string,
): { category: CatalogCategory; exercise: CatalogExercise } | undefined {
  for (const category of catalog.categories) {
    const exercise = category.exercises.find((e) => e.id === exerciseId);
    if (exercise) return { category, exercise };
  }
  return undefined;
}

/** First station of a category, or `undefined` when the catalog has no such category. */
export function firstExerciseId(catalog: Catalog, categoryId: CategoryId): string | undefined {
  return getCategory(catalog, categoryId)?.exercises[0]?.id;
}

export function exerciseWeight(
  exercise: CatalogExercise,
  sex: Sex,
): number | null {
  return sex === "male" ? exercise.weightMaleKg : exercise.weightFemaleKg;
}

/** The body-weight label (translated by the caller) or "12,5 kg" / "12.5 kg" for the locale. */
export function formatWeight(kg: number | null, locale: Locale, bodyWeightLabel: string): string {
  return kg === null ? bodyWeightLabel : `${formatNumber(kg, locale)} kg`;
}

/** Snapshot the catalog (name, weight for the athlete's sex) together with entered reps. */
export function buildResults(
  category: CatalogCategory,
  sex: Sex,
  reps: readonly (number | null)[],
): SessionResult[] {
  return category.exercises.map((exercise, index) => ({
    exerciseId: exercise.id,
    name: exercise.name,
    weightKg: exerciseWeight(exercise, sex),
    reps: reps[index] ?? null,
  }));
}
