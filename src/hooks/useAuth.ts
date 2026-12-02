"use client";

import { useSession } from "next-auth/react";
import { useMemo } from "react";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "competitor" | "admin";
}

export type AuthState =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "user"; user: AuthUser };

/** Who is using the app: nobody yet (loading), a guest, or a signed-in user. */
export function useAuth(): AuthState {
  const { data, status } = useSession();
  const id = data?.user?.id;
  const name = data?.user?.name ?? "";
  const email = data?.user?.email ?? "";
  const role = data?.user?.role ?? "competitor";

  return useMemo<AuthState>(() => {
    if (status === "loading") return { status: "loading" };
    if (status === "authenticated" && id) return { status: "user", user: { id, name, email, role } };
    return { status: "guest" };
  }, [status, id, name, email, role]);
}
