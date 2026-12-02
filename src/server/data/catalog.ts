import { asc, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { categories, exercises } from "@/db/schema";
import type { Catalog, CategoryId } from "@/domain/types";

const CATEGORY_ORDER: Record<string, number> = { bronce: 0, plata: 1, oro: 2 };

/** Active exercises per category, in station order, in the shape the client already consumes. */
export async function loadCatalog(db: Db): Promise<Catalog> {
  const categoryRows = await db.select().from(categories);
  const exerciseRows = await db
    .select()
    .from(exercises)
    .where(eq(exercises.active, true))
    .orderBy(asc(exercises.sortOrder));

  return {
    categories: categoryRows
      .sort((a, b) => (CATEGORY_ORDER[a.id] ?? 99) - (CATEGORY_ORDER[b.id] ?? 99))
      .map((category) => ({
        id: category.id as CategoryId,
        name: category.name,
        tiebreakExerciseId: category.tiebreakExerciseId,
        exercises: exerciseRows
          .filter((e) => e.categoryId === category.id)
          .map((e) => ({
            id: e.id,
            order: e.sortOrder,
            name: e.name,
            weightMaleKg: e.weightMaleKg,
            weightFemaleKg: e.weightFemaleKg,
          })),
      })),
  };
}
