import { EMPTY_APP_DATA, type AppData, type Profile, type Session } from "@/domain/types";
import type { Repository } from "./repository";
import { appDataSchema } from "./schema";

/** The subset of the Web Storage API the repository needs. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const STORAGE_KEY = "ifbb-fitness-tracker:v1";

export function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

/** localStorage when available (it can throw in private windows), memory otherwise. */
export function getBrowserStorage(): KeyValueStorage {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const probe = "__ifbb_probe__";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    // fall through to memory storage
  }
  return createMemoryStorage();
}

export class LocalStorageRepository implements Repository {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly key: string = STORAGE_KEY,
  ) {}

  private read(): AppData {
    const raw = this.storage.getItem(this.key);
    if (!raw) return { ...EMPTY_APP_DATA, sessions: [] };
    try {
      const parsed = appDataSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    } catch {
      // corrupted JSON, treated as empty
    }
    return { ...EMPTY_APP_DATA, sessions: [] };
  }

  private write(data: AppData): void {
    this.storage.setItem(this.key, JSON.stringify(data));
  }

  async load(): Promise<AppData> {
    return this.read();
  }

  async saveProfile(profile: Profile): Promise<void> {
    this.write({ ...this.read(), profile });
  }

  async upsertSession(session: Session): Promise<void> {
    const data = this.read();
    const index = data.sessions.findIndex((s) => s.id === session.id);
    const sessions =
      index === -1
        ? [...data.sessions, session]
        : data.sessions.map((s, i) => (i === index ? session : s));
    this.write({ ...data, sessions });
  }

  async deleteSession(id: string): Promise<void> {
    const data = this.read();
    this.write({ ...data, sessions: data.sessions.filter((s) => s.id !== id) });
  }

  async setLastExportedAt(isoTimestamp: string): Promise<void> {
    this.write({ ...this.read(), lastExportedAt: isoTimestamp });
  }

  async replaceData(next: Pick<AppData, "profile" | "sessions">): Promise<void> {
    this.write({ ...this.read(), profile: next.profile, sessions: next.sessions });
  }
}
