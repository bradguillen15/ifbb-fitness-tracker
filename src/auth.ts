import NextAuth from "next-auth";
import type { JWT } from "next-auth/jwt";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { getDb } from "@/db/client";
import { verifyPassword } from "@/server/auth/password";
import { resolveAuthSecret } from "@/server/auth/secret";
import { findUserByEmail } from "@/server/data/users";

const credentialsSchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
});

export const { handlers, auth } = NextAuth({
  providers: [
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
    jwt({ token, user }) {
      // `user` is only present at sign-in: persist the role in the token.
      if (user) token.role = user.role;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = (token as JWT).role === "admin" ? "admin" : "competitor";
      return session;
    },
  },
});
