import type { DefaultSession } from "next-auth";

export type UserRole = "competitor" | "admin";

declare module "next-auth" {
  interface User {
    role?: UserRole;
  }
  interface Session {
    user: { id: string; role: UserRole } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: UserRole;
    /** Epoch ms of the last time the user row was re-read. */
    checkedAt?: number;
  }
}
