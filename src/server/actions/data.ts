"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { bodyWeightSchema, profileDetailsSchema, profileSchema, saveWeightSchema, sessionSchema } from "@/data/schema";
import { getDb } from "@/db/client";
import type { AppData } from "@/domain/types";
import { LastAdminError } from "@/server/admin/errors";
import {
  DbRepository,
  MAX_UPLOAD_SESSIONS,
  MAX_UPLOAD_WEIGHTS,
  type GuestUploadResult,
} from "@/server/data/dbRepository";

/**
 * Server Actions behind the signed-in repository. The user id always comes from
 * the Auth.js session, never from the arguments, so a client cannot address
 * another user's data.
 */
async function repository(): Promise<DbRepository> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) throw new Error("Not authenticated");
  return new DbRepository(getDb(), userId);
}

const uploadSchema = z.object({
  sessions: z.array(sessionSchema).max(MAX_UPLOAD_SESSIONS),
  bodyWeights: profileSchema.shape.bodyWeights.max(MAX_UPLOAD_WEIGHTS),
  profile: profileSchema.pick({ sex: true, mainCategory: true, heightCm: true }).nullable().optional(),
});

export type DeleteAccountResult = { ok: true } | { ok: false; error: "last_admin" };

export async function loadDataAction(): Promise<AppData> {
  return (await repository()).load();
}

export async function saveProfileAction(input: unknown): Promise<void> {
  const profile = profileDetailsSchema.parse(input);
  await (await repository()).saveProfile(profile);
}

export async function saveWeightAction(input: unknown): Promise<void> {
  const { entry, replacesDate } = saveWeightSchema.parse(input);
  await (await repository()).saveWeight(entry, replacesDate);
}

export async function deleteWeightAction(date: unknown): Promise<void> {
  await (await repository()).deleteWeight(bodyWeightSchema.shape.date.parse(date));
}

export async function upsertSessionAction(input: unknown): Promise<void> {
  const session = sessionSchema.parse(input);
  await (await repository()).upsertSession(session);
}

export async function restoreSessionAction(input: unknown): Promise<void> {
  const session = sessionSchema.parse(input);
  await (await repository()).restoreSession(session);
}

export async function deleteSessionAction(id: unknown): Promise<void> {
  await (await repository()).deleteSession(z.string().min(1).max(64).parse(id));
}

export async function uploadGuestDataAction(input: unknown): Promise<GuestUploadResult> {
  const upload = uploadSchema.parse(input);
  return (await repository()).uploadGuestData(upload);
}

/** Deletes the signed-in user's account and data. The target is always the session user. */
export async function deleteAccountAction(): Promise<DeleteAccountResult> {
  try {
    await (await repository()).deleteAccount();
    return { ok: true };
  } catch (error) {
    // Returned, not thrown: production builds hide the message of a thrown error.
    if (error instanceof LastAdminError) return { ok: false, error: "last_admin" };
    throw error;
  }
}
