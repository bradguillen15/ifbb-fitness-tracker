"use server";

import { auth } from "@/auth";
import {
  reorderExercisesSchema,
  replaceExerciseSchema,
  setTiebreakSchema,
  setUserRoleSchema,
  updateExerciseSchema,
} from "@/data/adminSchema";
import { getDb } from "@/db/client";
import { toFailure, type AdminResult } from "@/server/admin/result";
import { AdminRepository } from "@/server/data/adminRepository";

/**
 * Server Actions of the admin panel. The caller is identified by the Auth.js session only;
 * AdminRepository then re-reads the role from the database before every operation, so
 * neither the arguments nor a stale token can grant access.
 */
async function run<T>(operation: (repository: AdminRepository) => Promise<T>): Promise<AdminResult<T>> {
  const session = await auth();
  try {
    return { ok: true, data: await operation(new AdminRepository(getDb(), session?.user?.id)) };
  } catch (error) {
    return toFailure(error);
  }
}

export async function updateExerciseAction(input: unknown) {
  return run(async (repository) => repository.updateExercise(updateExerciseSchema.parse(input)));
}

export async function replaceExerciseAction(input: unknown) {
  return run(async (repository) => repository.replaceExercise(replaceExerciseSchema.parse(input)));
}

export async function reorderExercisesAction(input: unknown) {
  return run(async (repository) => repository.reorderExercises(reorderExercisesSchema.parse(input)));
}

export async function setTiebreakAction(input: unknown) {
  return run(async (repository) => repository.setTiebreak(setTiebreakSchema.parse(input)));
}

export async function setUserRoleAction(input: unknown) {
  return run(async (repository) => repository.setUserRole(setUserRoleSchema.parse(input)));
}
