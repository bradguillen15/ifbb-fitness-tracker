import NextAuth from "next-auth";
import type { JWT } from "next-auth/jwt";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { z } from "zod";
import { getDb } from "@/db/client";
import { isGoogleConfigured, upsertGoogleUser, type GoogleProfile } from "@/server/auth/google";
import { verifyPassword } from "@/server/auth/password";
import { resolveAuthSecret } from "@/server/auth/secret";
import { findUserByEmail } from "@/server/data/users";

const credentialsSchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
});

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
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const user = await findUserByEmail(getDb(), parsed.data.email);
        // Google-only accounts have no password hash and cannot sign in this way.
        if (!user?.passwordHash) return null;
        if (!(await verifyPassword(parsed.data.password, user.passwordHash))) return null;

        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  session: { strategy: "jwt" },
  secret: resolveAuthSecret(process.env),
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
      } else if (user?.id) {
        token.sub = user.id;
        token.role = user.role;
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
