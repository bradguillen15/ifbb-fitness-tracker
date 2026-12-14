import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";
import { DEFAULT_COUNTRY_CODE } from "@/domain/country";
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
  /** Credential generation: bumped whenever a password is removed. */
  authVersion: number;
}

/** True only when both OAuth credentials are present: the provider is then enabled. */
export function isGoogleConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env.AUTH_GOOGLE_ID?.trim() && env.AUTH_GOOGLE_SECRET?.trim());
}

/**
 * Resolves the account for a Google sign-in: links to the existing user with the
 * same (verified) email, or creates a competitor without password or profile.
 * Linking to a password account removes its password (see the comment below).
 * Returns null when the email is missing or not verified by Google.
 */
export async function upsertGoogleUser(db: Db, profile: GoogleProfile): Promise<GoogleUser | null> {
  const email = profile.email?.trim().toLowerCase();
  if (!email || profile.email_verified !== true) return null;

  const existing = await findUserByEmail(db, email);
  if (existing) {
    // Sign-up does not verify email ownership, so an attacker may have pre-registered
    // this address with a password they know. Google just proved the real owner, so
    // drop the unverified password: only Google can sign in to this account from now on.
    // Bumping authVersion also revokes any JWT the attacker already holds.
    if (existing.passwordHash !== null) {
      const authVersion = existing.authVersion + 1;
      await db.update(users).set({ passwordHash: null, authVersion }).where(eq(users.id, existing.id));
      return { id: existing.id, role: existing.role, authVersion };
    }
    return { id: existing.id, role: existing.role, authVersion: existing.authVersion };
  }

  const id = randomUUID();
  try {
    await db.insert(users).values({
      id,
      name: profile.name?.trim().slice(0, 60) || nameFromEmail(email),
      email,
      passwordHash: null,
      role: "competitor",
      countryCode: DEFAULT_COUNTRY_CODE,
    });
  } catch (error) {
    // A concurrent first sign-in created the row between the lookup and the insert.
    const raced = await findUserByEmail(db, email);
    if (raced) return { id: raced.id, role: raced.role, authVersion: raced.authVersion };
    throw error;
  }
  return { id, role: "competitor", authVersion: 0 };
}
