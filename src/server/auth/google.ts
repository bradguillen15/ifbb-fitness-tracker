import { randomUUID } from "node:crypto";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";
import { findUserByEmail } from "@/server/data/users";
import { nameFromEmail } from "./register";

export interface GoogleProfile {
  email?: string | null;
  email_verified?: boolean | null;
  name?: string | null;
}

export interface GoogleUser {
  id: string;
  role: "competitor" | "admin";
}

/** True only when both OAuth credentials are present: the provider is then enabled. */
export function isGoogleConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env.AUTH_GOOGLE_ID?.trim() && env.AUTH_GOOGLE_SECRET?.trim());
}

/**
 * Resolves the account for a Google sign-in: links to the existing user with the
 * same (verified) email, or creates a competitor without password or profile.
 * Returns null when the email is missing or not verified by Google.
 */
export async function upsertGoogleUser(db: Db, profile: GoogleProfile): Promise<GoogleUser | null> {
  const email = profile.email?.trim().toLowerCase();
  if (!email || profile.email_verified !== true) return null;

  const existing = await findUserByEmail(db, email);
  if (existing) return { id: existing.id, role: existing.role };

  const id = randomUUID();
  try {
    await db.insert(users).values({
      id,
      name: profile.name?.trim().slice(0, 60) || nameFromEmail(email),
      email,
      passwordHash: null,
      role: "competitor",
    });
  } catch (error) {
    // A concurrent first sign-in created the row between the lookup and the insert.
    const raced = await findUserByEmail(db, email);
    if (raced) return { id: raced.id, role: raced.role };
    throw error;
  }
  return { id, role: "competitor" };
}
