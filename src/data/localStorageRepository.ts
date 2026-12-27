import { editWeight, removeWeight } from "@/domain/bodyWeight";
import { EMPTY_APP_DATA, type AppData, type BodyWeightEntry, type ProfileDetails, type Session } from "@/domain/types";
import { normalizeSession } from "@/domain/session";
import type { Repository } from "./repository";
import { appDataSchema, storedAppDataSchema } from "./schema";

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
      const parsed = storedAppDataSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    } catch {
      // corrupted JSON, treated as empty
    }
    return { ...EMPTY_APP_DATA, sessions: [] };
  }

  /** Throws on data `read` would reject: storing it would lose everything on the next load. */
  private write(data: AppData): void {
    this.storage.setItem(this.key, JSON.stringify(appDataSchema.parse(data)));
  }

  async load(): Promise<AppData> {
    return this.read();
  }

  async saveProfile(profile: ProfileDetails): Promise<void> {
    const data = this.read();
    this.write({ ...data, profile: { ...profile, bodyWeights: data.profile?.bodyWeights ?? [] } });
  }

  async saveWeight(entry: BodyWeightEntry, replacesDate: string = entry.date): Promise<void> {
    this.changeWeights((weights) => editWeight(weights, replacesDate, entry));
  }

  async deleteWeight(date: string): Promise<void> {
    this.changeWeights((weights) => removeWeight(weights, date));
  }

  private changeWeights(change: (weights: BodyWeightEntry[]) => BodyWeightEntry[]): void {
    const data = this.read();
    if (!data.profile) throw new Error("Body weights need a profile");
    this.write({ ...data, profile: { ...data.profile, bodyWeights: change(data.profile.bodyWeights) } });
  }

  async upsertSession(session: Session): Promise<void> {
    const data = this.read();
    const index = data.sessions.findIndex((s) => s.id === session.id);
    // Same rule as the database: only a new session borrows the body weight on record.
    const normalized = normalizeSession(
      session,
      index === -1 ? (data.profile?.bodyWeights ?? []) : [],
    );
    const sessions =
      index === -1
        ? [...data.sessions, normalized]
        : data.sessions.map((s, i) => (i === index ? normalized : s));
    this.write({ ...data, sessions });
  }

  async restoreSession(session: Session): Promise<void> {
    const data = this.read();
    const others = data.sessions.filter((s) => s.id !== session.id);
    this.write({ ...data, sessions: [...others, normalizeSession(session, [])] });
  }

  async deleteSession(id: string): Promise<void> {
    const data = this.read();
    this.write({ ...data, sessions: data.sessions.filter((s) => s.id !== id) });
  }
}
