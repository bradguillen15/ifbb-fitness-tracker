"use client";

import { SessionProvider } from "next-auth/react";

/** Auth.js session for client components, read from /api/auth/session so pages stay static. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <SessionProvider refetchOnWindowFocus={false}>{children}</SessionProvider>;
}
