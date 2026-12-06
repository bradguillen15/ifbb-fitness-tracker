import NextAuth from "next-auth";
import type { JWT } from "next-auth/jwt";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { getDb } from "@/db/client";
import { isGoogleConfigured, upsertGoogleUser, type GoogleProfile } from "@/server/auth/google";
import { authenticateCredentials } from "@/server/auth/credentials";
import { isAuthVersionCurrent } from "@/server/auth/session";
import { resolveAuthSecret } from "@/server/auth/secret";
import { findUserById } from "@/server/data/users";
import { clientIpFrom } from "@/server/security/clientIp";
import { DbRateLimiter } from "@/server/security/rateLimit";

/** Session lifetime, and how often a live session re-reads the user row. */
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const USER_RECHECK_MS = 15 * 60 * 1000;

const googleEnabled = isGoogleConfigured(process.env);

export const { handlers, auth } = NextAuth({
  providers: [
    // Only registered when both credentials exist, so dev and e2e need no Google setup.
    // Reads AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from the environment.
    ...(googleEnabled ? [Google] : []),
    Credentials({
      credentials: {
        email: { label: "Correo", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(raw, request) {
        const db = getDb();
        const user = await authenticateCredentials(db, new DbRateLimiter(db), raw, clientIpFrom(request.headers));
        return user;
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS },
  secret: resolveAuthSecret(process.env),
  // Required by Auth.js whenever the host is not pinned. When `AUTH_URL` is set (production
  // must set it) Auth.js builds every callback/redirect URL from it and ignores the request
  // Host header, so a spoofed Host cannot redirect the OAuth flow. See README.
  trustHost: true,
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      // Unverified Google emails never sign in (and never link to an existing account).
      return (await upsertGoogleUser(getDb(), profile as GoogleProfile)) !== null;
    },
    async jwt({ token, user, account, profile }) {
      // `user`, `account` and `profile` are only present at sign-in.
      if (account?.provider === "google") {
        // The Google subject is not our user id: point the token at the DB row.
        const dbUser = await upsertGoogleUser(getDb(), profile as GoogleProfile);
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
        token.checkedAt = Date.now();
        return token;
      }
      // Later invocations: periodically re-read the user so deleted accounts lose their
      // session and role changes apply. Returning null makes Auth.js clear the cookie.
      if (!token.checkedAt || Date.now() - token.checkedAt > USER_RECHECK_MS) {
        const dbUser = token.sub ? await findUserById(getDb(), token.sub) : null;
        if (!dbUser || !isAuthVersionCurrent(token.authVersion, dbUser.authVersion)) return null;
        token.role = dbUser.role;
        token.checkedAt = Date.now();
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = (token as JWT).role === "admin" ? "admin" : "competitor";
      return session;
    },
  },
});
