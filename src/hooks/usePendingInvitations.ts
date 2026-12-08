"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Pending team invitations of the signed-in user, for the navigation badge. One shared store
 * (the drawer and the sidebar both show the badge) fed by a cheap GET; it is refreshed on every
 * navigation, when the window regains focus, and after the user answers an invitation.
 */
let count = 0;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function refreshPendingInvitations(): Promise<void> {
  inflight ??= fetch("/api/teams/invitations/count", { cache: "no-store" })
    .then((response) => (response.ok ? (response.json() as Promise<{ count?: unknown }>) : null))
    .then((body) => {
      if (body && typeof body.count === "number" && body.count !== count) {
        count = body.count;
        for (const listener of listeners) listener();
      }
    })
    .catch(() => undefined)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** The number of pending invitations; zero for guests and while unknown. */
export function usePendingInvitationCount(userId: string | undefined): number {
  const pathname = usePathname();
  const value = useSyncExternalStore(subscribe, () => count, () => 0);

  useEffect(() => {
    if (!userId) return;
    void refreshPendingInvitations();
    const onFocus = () => void refreshPendingInvitations();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [userId, pathname]);

  return userId ? value : 0;
}
