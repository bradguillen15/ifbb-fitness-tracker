"use client";

import { useSyncExternalStore } from "react";
import { getAccountStore, getGuestStore, getPendingStore } from "@/data/stores";
import { useAuth } from "@/hooks/useAuth";
import { getCatalogStore } from "@/data/catalogStore";
import { EMPTY_APP_DATA } from "@/domain/types";

/**
 * Profile + sessions from the right place: this browser for guests, the
 * database for signed-in users. Screens never branch on it. `ready` stays false
 * until the auth state is known and the data has been read.
 */
export function useAppData() {
  const auth = useAuth();
  const store =
    auth.status === "user"
      ? getAccountStore(auth.user.id)
      : auth.status === "guest"
        ? getGuestStore()
        : getPendingStore();
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  return {
    store,
    ready: snapshot.status === "ready",
    data: snapshot.status === "ready" ? snapshot.data : EMPTY_APP_DATA,
  };
}

/** Catalog from GET /api/catalog (bundled copy as offline fallback). */
export function useCatalog() {
  const store = getCatalogStore();
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  return snapshot.status === "ready" ? snapshot.catalog : null;
}
