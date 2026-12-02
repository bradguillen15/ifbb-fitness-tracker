import { z } from "zod";
import { isISODate } from "@/domain/dates";
import { STATION_COUNT } from "@/domain/types";

const isoDate = z.string().refine(isISODate, { message: "fecha inválida" });
const categoryId = z.enum(["bronce", "plata", "oro"]);

export const resultSchema = z.object({
  exerciseId: z.string().min(1),
  name: z.string().min(1),
  weightKg: z.number().nonnegative().nullable(),
  reps: z.number().int().min(0).nullable(),
});

export const sessionSchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  categoryId,
  type: z.enum(["training", "competition"]),
  bodyWeightKg: z.number().positive().nullable(),
  results: z.array(resultSchema).length(STATION_COUNT),
  totalReps: z.number().int().min(0),
  complete: z.boolean(),
  notes: z.string(),
});

export const profileSchema = z.object({
  name: z.string(),
  sex: z.enum(["male", "female"]),
  mainCategory: categoryId,
  bodyWeights: z.array(z.object({ date: isoDate, kg: z.number().positive() })),
});

export const appDataSchema = z.object({
  profile: profileSchema.nullable(),
  sessions: z.array(sessionSchema),
  lastExportedAt: z.string().nullable(),
});

export const EXPORT_APP_ID = "ifbb-fitness-tracker";
export const EXPORT_VERSION = 1;

export const exportFileSchema = z.object({
  app: z.literal(EXPORT_APP_ID),
  version: z.literal(EXPORT_VERSION),
  exportedAt: z.string(),
  profile: profileSchema.nullable(),
  sessions: z.array(sessionSchema),
});

export const catalogSchema = z.object({
  categories: z.array(
    z.object({
      id: categoryId,
      name: z.string(),
      tiebreakExerciseId: z.string(),
      exercises: z
        .array(
          z.object({
            id: z.string(),
            order: z.number().int(),
            name: z.string(),
            weightMaleKg: z.number().nullable(),
            weightFemaleKg: z.number().nullable(),
          }),
        )
        .length(STATION_COUNT),
    }),
  ),
});
