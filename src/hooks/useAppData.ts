"use client";

import { useSyncExternalStore } from "react";
import { getAppStore } from "@/data/store";
import { getCatalogStore } from "@/data/catalogStore";
import { EMPTY_APP_DATA } from "@/domain/types";

/** Local profile + sessions. `ready` stays false until the client has read storage. */
export function useAppData() {
  const store = getAppStore();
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
