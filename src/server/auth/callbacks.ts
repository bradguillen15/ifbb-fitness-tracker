import type { JWT } from "next-auth/jwt";
import type { GoogleProfile, GoogleUser } from "./google";
import { isAuthVersionCurrent } from "./session";

/** How often a live session re-reads the user row. */
export const USER_RECHECK_MS = 15 * 60 * 1000;

type Role = "competitor" | "admin";

export interface AuthCallbackDeps {
  /** Resolves (or creates) the account for a Google profile; null when the email is unverified. */
  upsertGoogleUser: (profile: GoogleProfile) => Promise<GoogleUser | null>;
  /** Reads the user row by id; null when the account no longer exists. */
  findUserById: (id: string) => Promise<{ role: Role; authVersion: number } | null>;
  now: () => number;
}

interface JwtArgs {
  token: JWT;
  user?: { id?: string; role?: Role; authVersion?: number } | null;
  account?: { provider?: string } | null;
  profile?: unknown;
}

/**
 * The Auth.js callbacks with their database access injected, so the rules are unit-testable.
 * `src/auth.ts` wires them to the real database.
 */
export function createAuthCallbacks(deps: AuthCallbackDeps) {
  return {
    async signIn({ account, profile }: { account?: { provider?: string } | null; profile?: unknown }) {
      if (account?.provider !== "google") return true;
      // Unverified Google emails never sign in (and never link to an existing account).
      return (await deps.upsertGoogleUser(profile as GoogleProfile)) !== null;
    },

    async jwt({ token, user, account, profile }: JwtArgs): Promise<JWT | null> {
      // `user`, `account` and `profile` are only present at sign-in.
      if (account?.provider === "google") {
        // The Google subject is not our user id: point the token at the DB row.
        const dbUser = await deps.upsertGoogleUser(profile as GoogleProfile);
        if (!dbUser) throw new Error("Google sign-in without a verified email");
        token.sub = dbUser.id;
        token.role = dbUser.role;
        token.authVersion = dbUser.authVersion;
      } else if (user?.id) {
        token.sub = user.id;
        token.role = user.role;
        token.authVersion = user.authVersion ?? 0;
      }
      if (user?.id || account) {
        token.checkedAt = deps.now();
        return token;
      }
      // Later invocations: periodically re-read the user so deleted accounts lose their
      // session and role changes apply. Returning null makes Auth.js clear the cookie.
      if (!token.checkedAt || deps.now() - token.checkedAt > USER_RECHECK_MS) {
        const dbUser = token.sub ? await deps.findUserById(token.sub) : null;
        if (!dbUser || !isAuthVersionCurrent(token.authVersion, dbUser.authVersion)) return null;
        token.role = dbUser.role;
        token.checkedAt = deps.now();
      }
      return token;
    },

    session<S extends { user: { id: string; role: Role } }>({ session, token }: { session: S; token: JWT }): S {
      session.user.id = token.sub ?? "";
      session.user.role = token.role === "admin" ? "admin" : "competitor";
      return session;
    },
  };
}
