import type { DefaultSession } from "next-auth";

export type UserRole = "competitor" | "admin";

declare module "next-auth" {
  interface User {
    role?: UserRole;
    authVersion?: number;
  }
  interface Session {
    user: { id: string; role: UserRole } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: UserRole;
    /** `users.auth_version` captured at sign-in; a mismatch at recheck ends the session. */
    authVersion?: number;
    /** Epoch ms of the last time the user row was re-read. */
    checkedAt?: number;
  }
}
