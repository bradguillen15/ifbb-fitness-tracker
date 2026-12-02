"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { appDataSchema, profileSchema, sessionSchema } from "@/data/schema";
import { getDb } from "@/db/client";
import type { AppData } from "@/domain/types";
import {
  DbRepository,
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

const replaceSchema = z.object({
  profile: appDataSchema.shape.profile,
  sessions: z.array(sessionSchema).max(5000),
});

const uploadSchema = z.object({
  sessions: z.array(sessionSchema).max(5000),
  bodyWeights: profileSchema.shape.bodyWeights.max(2000),
});

export async function loadDataAction(): Promise<AppData> {
  return (await repository()).load();
}

export async function saveProfileAction(input: unknown): Promise<void> {
  const profile = profileSchema.parse(input);
  await (await repository()).saveProfile(profile);
}

export async function upsertSessionAction(input: unknown): Promise<void> {
  const session = sessionSchema.parse(input);
  await (await repository()).upsertSession(session);
}

export async function deleteSessionAction(id: unknown): Promise<void> {
  await (await repository()).deleteSession(z.string().min(1).parse(id));
}

export async function setLastExportedAtAction(isoTimestamp: unknown): Promise<void> {
  await (await repository()).setLastExportedAt(z.string().min(1).parse(isoTimestamp));
}

export async function replaceDataAction(input: unknown): Promise<void> {
  const data = replaceSchema.parse(input);
  await (await repository()).replaceData(data);
}

export async function uploadGuestDataAction(input: unknown): Promise<GuestUploadResult> {
  const upload = uploadSchema.parse(input);
  return (await repository()).uploadGuestData(upload);
}
