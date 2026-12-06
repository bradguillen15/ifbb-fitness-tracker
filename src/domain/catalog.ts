import type {
  Catalog,
  CatalogCategory,
  CatalogExercise,
  CategoryId,
  Sex,
  SessionResult,
} from "./types";

export const CATEGORY_IDS = ["bronce", "plata", "oro"] as const satisfies readonly CategoryId[];

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  bronce: "Bronce",
  plata: "Plata",
  oro: "Oro",
};

export const CATEGORY_COLORS: Record<CategoryId, string> = {
  bronce: "#C8742B",
  plata: "#9AA3AD",
  oro: "#E2B33C",
};

/** Brighter bronze, readable as text on the dark background. */
export const CATEGORY_TEXT_COLORS: Record<CategoryId, string> = {
  bronce: "#E8955A",
  plata: "#9AA3AD",
  oro: "#E2B33C",
};

export function getCategory(
  catalog: Catalog,
  id: CategoryId,
): CatalogCategory | undefined {
  return catalog.categories.find((c) => c.id === id);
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

/** "Peso corporal" or "12.5 kg". */
export function formatWeight(kg: number | null): string {
  return kg === null ? "Peso corporal" : `${kg} kg`;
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
