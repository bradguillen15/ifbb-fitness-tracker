import { z } from "zod";
import { CATEGORY_IDS } from "@/domain/catalog";
import { MAX_EXERCISE_NAME_LENGTH, MAX_WEIGHT_KG } from "@/domain/limits";
import { STATION_COUNT } from "@/domain/types";

const id = z.string().min(1).max(64);
const weightKg = z.number().positive().max(MAX_WEIGHT_KG).nullable();

const exerciseFields = {
  name: z.string().trim().min(1).max(MAX_EXERCISE_NAME_LENGTH),
  /** Null means body weight. */
  weightMaleKg: weightKg,
  weightFemaleKg: weightKg,
};

export const updateExerciseSchema = z.object({ id, ...exerciseFields });
export type UpdateExerciseInput = z.infer<typeof updateExerciseSchema>;

/** Deactivates `id` and creates a new exercise in its station. */
export const replaceExerciseSchema = z.object({ id, ...exerciseFields });
export type ReplaceExerciseInput = z.infer<typeof replaceExerciseSchema>;

export const reorderExercisesSchema = z.object({
  categoryId: z.enum(CATEGORY_IDS),
  exerciseIds: z.array(id).length(STATION_COUNT),
});
export type ReorderExercisesInput = z.infer<typeof reorderExercisesSchema>;

export const setTiebreakSchema = z.object({ categoryId: z.enum(CATEGORY_IDS), exerciseId: id });
export type SetTiebreakInput = z.infer<typeof setTiebreakSchema>;

export const setUserRoleSchema = z.object({ userId: id, role: z.enum(["competitor", "admin"]) });
export type SetUserRoleInput = z.infer<typeof setUserRoleSchema>;
