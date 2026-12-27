import { z } from "zod";
import { CATEGORY_IDS } from "@/domain/catalog";
import { isISODate } from "@/domain/dates";
import {
  MAX_EXERCISE_NAME_LENGTH,
  MAX_HEIGHT_CM,
  MAX_PROFILE_NAME_LENGTH,
  MAX_REPS,
  MAX_WEIGHT_KG,
  MIN_HEIGHT_CM,
} from "@/domain/limits";
import { SEXES, STATION_COUNT } from "@/domain/types";

const isoDate = z.string().refine(isISODate, { message: "fecha inválida" });
/** Upper bounds keep a hostile or buggy client from storing megabytes per row. */
const id = z.string().min(1).max(64);
const categoryId = z.enum(CATEGORY_IDS);

export const resultSchema = z.object({
  exerciseId: id,
  name: z.string().min(1).max(MAX_EXERCISE_NAME_LENGTH),
  weightKg: z.number().nonnegative().max(MAX_WEIGHT_KG).nullable(),
  reps: z.number().int().min(0).max(MAX_REPS).nullable(),
});

export const sessionSchema = z.object({
  id,
  date: isoDate,
  categoryId,
  type: z.enum(["training", "competition"]),
  bodyWeightKg: z.number().positive().max(MAX_WEIGHT_KG).nullable(),
  results: z.array(resultSchema).length(STATION_COUNT),
  totalReps: z.number().int().min(0).max(MAX_REPS * STATION_COUNT),
  complete: z.boolean(),
  notes: z.string().max(1000),
});

export const bodyWeightSchema = z.object({ date: isoDate, kg: z.number().positive().max(MAX_WEIGHT_KG) });

export const profileSchema = z.object({
  // Empty for guests, whose profile has no name.
  name: z.string().max(MAX_PROFILE_NAME_LENGTH),
  sex: z.enum(SEXES),
  mainCategory: categoryId,
  heightCm: z.number().min(MIN_HEIGHT_CM).max(MAX_HEIGHT_CM).optional(),
  bodyWeights: z.array(bodyWeightSchema),
});

export const profileDetailsSchema = profileSchema.omit({ bodyWeights: true });

export const saveWeightSchema = z.object({ entry: bodyWeightSchema, replacesDate: isoDate.optional() });

export const appDataSchema = z.object({
  profile: profileSchema.nullable(),
  sessions: z.array(sessionSchema),
});

/**
 * Guest data as found in the browser. Older versions could store a longer name, which must be
 * shortened here: rejecting it would hide every session.
 */
export const storedAppDataSchema = appDataSchema.extend({
  profile: profileSchema
    .extend({ name: z.string().transform((name) => name.slice(0, MAX_PROFILE_NAME_LENGTH)) })
    .nullable(),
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
            imageUrl: z.string().nullish(),
            imageCredit: z.string().nullish(),
          }),
        )
        .length(STATION_COUNT),
    }),
  ),
});
