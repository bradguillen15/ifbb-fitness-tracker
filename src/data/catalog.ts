import type { Catalog, CatalogExercise, CategoryId } from "@/domain/types";

/**
 * Static catalog mirroring docs/BRD.md ("Categorías: ejercicios y pesos").
 * Single source for the database seed and the offline fallback of the client;
 * the app itself reads the catalog from the database via GET /api/catalog.
 * `null` weight means body weight.
 */
type Row = [name: string, male: number | null, female: number | null];

function exercises(category: CategoryId, rows: Row[]): CatalogExercise[] {
  return rows.map(([name, weightMaleKg, weightFemaleKg], index) => ({
    id: `${category}-${index + 1}`,
    order: index + 1,
    name,
    weightMaleKg,
    weightFemaleKg,
  }));
}

export const catalog: Catalog = {
  categories: [
    {
      id: "bronce",
      name: "Bronce",
      tiebreakExerciseId: "bronce-6",
      exercises: exercises("bronce", [
        ["Chin ups supino (talones en el piso)", null, null],
        ["Kettlebell squat", 32, 24],
        ["Push ups (codos abiertos)", null, null],
        ["Lunges hacia atrás con mancuerna", 12.5, 7.5],
        ["Sit ups", null, null],
        ["Kettlebell swing completo", 12, 8],
      ]),
    },
    {
      id: "plata",
      name: "Plata",
      tiebreakExerciseId: "plata-6",
      exercises: exercises("plata", [
        ["Pull ups acostado", null, null],
        ["Jefferson squat", 60, 40],
        ["Dips en banco", null, null],
        ["Lunges estáticos con mancuernas", 15, 10],
        ["Sit ups con disco en el pecho", 10, 10],
        ["Snatch con kettlebell", 12, 8],
      ]),
    },
    {
      id: "oro",
      name: "Oro",
      tiebreakExerciseId: "oro-6",
      exercises: exercises("oro", [
        ["Chin ups (prono, estricto)", null, null],
        ["Kettlebell squat and pull", 32, 24],
        ["Dips (pies al frente)", null, null],
        ["Walking lunges con barra", 50, 30],
        ["Toes to bar", null, null],
        ["Burpees & devil press (mancuernas)", 15, 10],
      ]),
    },
  ],
};
