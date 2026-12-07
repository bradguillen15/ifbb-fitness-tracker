import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { getDb } from "@/db/client";
import { isGoogleConfigured, upsertGoogleUser } from "@/server/auth/google";
import { authenticateCredentials } from "@/server/auth/credentials";
import { createAuthCallbacks } from "@/server/auth/callbacks";
import { resolveAuthSecret } from "@/server/auth/secret";
import { findUserById } from "@/server/data/users";
import { clientIpFrom } from "@/server/security/clientIp";
import { DbRateLimiter } from "@/server/security/rateLimit";

/** Session lifetime. The user-row recheck interval lives with the callbacks. */
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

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
  logger: {
    // A wrong password is an expected outcome, not a server fault: skip Auth.js's stack trace.
    error(error) {
      if (error.name === "CredentialsSignin") return;
      console.error(error);
    },
  },
  secret: resolveAuthSecret(process.env),
  // Required by Auth.js whenever the host is not pinned. When `AUTH_URL` is set (production
  // must set it) Auth.js builds every callback/redirect URL from it and ignores the request
  // Host header, so a spoofed Host cannot redirect the OAuth flow. See README.
  trustHost: true,
  callbacks: createAuthCallbacks({
    upsertGoogleUser: (profile) => upsertGoogleUser(getDb(), profile),
    findUserById: (id) => findUserById(getDb(), id),
    now: Date.now,
  }),
});
