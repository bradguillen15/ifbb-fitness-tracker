import { asc, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { categories, exercises } from "@/db/schema";
import { CATEGORY_IDS } from "@/domain/catalog";
import type { Catalog, CategoryId } from "@/domain/types";

const categoryRank = (id: string) => {
  const rank = (CATEGORY_IDS as readonly string[]).indexOf(id);
  return rank === -1 ? CATEGORY_IDS.length : rank;
};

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
      .sort((a, b) => categoryRank(a.id) - categoryRank(b.id))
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
            // Omitted when empty so the payload matches the static catalog.
            ...(e.imageUrl ? { imageUrl: e.imageUrl } : {}),
            ...(e.imageUrl && e.imageCredit ? { imageCredit: e.imageCredit } : {}),
          })),
      })),
  };
}
