import type { AppData } from "@/domain/types";
import { getBrowserStorage, LocalStorageRepository } from "./localStorageRepository";
import { ServerRepository } from "./serverRepository";
import { AppStore } from "./store";

/** A store that never leaves "loading": used while the auth state is still unknown. */
const PENDING_STORE = new AppStore({
  load: () => new Promise<AppData>(() => {}),
  saveProfile: () => Promise.resolve(),
  saveWeight: () => Promise.resolve(),
  deleteWeight: () => Promise.resolve(),
  upsertSession: () => Promise.resolve(),
  restoreSession: () => Promise.resolve(),
  deleteSession: () => Promise.resolve(),
});

let guestStore: AppStore | null = null;
let accountStore: { userId: string; store: AppStore } | null = null;

function guest(): AppStore {
  if (!guestStore) guestStore = new AppStore(new LocalStorageRepository(getBrowserStorage()));
  return guestStore;
}

/** Guest data lives in this browser's localStorage. */
export function getGuestStore(): AppStore {
  // Signing out drops the cached account data so the next sign-in reads fresh.
  accountStore = null;
  return guest();
}

/** Re-read the guest data, for example after it was cleared. Keeps any account store. */
export function reloadGuestStore(): Promise<void> {
  return guest().reload();
}

/** Re-read the signed-in data, for example after uploading guest sessions. */
export function reloadAccountStore(userId: string): Promise<void> {
  return getAccountStore(userId).reload();
}

/** Signed-in data lives in the database, reached through Server Actions. */
export function getAccountStore(userId: string): AppStore {
  if (!accountStore || accountStore.userId !== userId) {
    accountStore = { userId, store: new AppStore(new ServerRepository()) };
  }
  return accountStore.store;
}

export function getPendingStore(): AppStore {
  return PENDING_STORE;
}
