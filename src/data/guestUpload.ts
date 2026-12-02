import type { Session } from "@/domain/types";
import { STORAGE_KEY, type KeyValueStorage } from "./localStorageRepository";

const UPLOADED_KEY = "ifbb-fitness-tracker:uploaded:v1";

function readMap(storage: KeyValueStorage): Record<string, string[]> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(UPLOADED_KEY) ?? "{}");
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, string[]>;
    }
  } catch {
    // corrupted value, treated as empty
  }
  return {};
}

/** Ids of local sessions already uploaded to this account (kept until local data is cleared). */
export function readUploadedIds(storage: KeyValueStorage, userId: string): Set<string> {
  const ids = readMap(storage)[userId];
  return new Set(Array.isArray(ids) ? ids : []);
}

export function markUploaded(storage: KeyValueStorage, userId: string, sessionIds: readonly string[]): void {
  const map = readMap(storage);
  map[userId] = [...new Set([...(map[userId] ?? []), ...sessionIds])];
  storage.setItem(UPLOADED_KEY, JSON.stringify(map));
}

/** Local sessions the account has not received yet. */
export function pendingGuestSessions(sessions: readonly Session[], uploaded: ReadonlySet<string>): Session[] {
  return sessions.filter((s) => !uploaded.has(s.id));
}

/** Removes the guest data (and the upload bookkeeping) from this browser. */
export function clearGuestData(storage: KeyValueStorage): void {
  storage.removeItem(STORAGE_KEY);
  storage.removeItem(UPLOADED_KEY);
}
