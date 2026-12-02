import { EMPTY_APP_DATA, type AppData, type Profile, type Session } from "@/domain/types";
import type { Repository } from "./repository";

export type StoreSnapshot =
  | { status: "loading" }
  | { status: "ready"; data: AppData };

const LOADING: StoreSnapshot = { status: "loading" };

/**
 * In-memory cache over a Repository, shaped for useSyncExternalStore.
 * Nothing touches storage until the first client-side subscription, so
 * server render and hydration both see the "loading" snapshot.
 */
export class AppStore {
  private snapshot: StoreSnapshot = LOADING;
  private readonly listeners = new Set<() => void>();
  private started = false;

  constructor(private readonly repository: Repository) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    this.start();
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): StoreSnapshot => this.snapshot;

  getServerSnapshot = (): StoreSnapshot => LOADING;

  private start() {
    if (this.started) return;
    this.started = true;
    void this.repository.load().then(
      (data) => this.set({ status: "ready", data }),
      // Keep the loading state: an unavailable repository must not show empty data.
      () => undefined,
    );
  }

  /** Re-read everything from the repository (after a failed write or a local clear). */
  async reload(): Promise<void> {
    const data = await this.repository.load();
    this.set({ status: "ready", data });
  }

  /** Runs a repository write; if it fails the optimistic change is rolled back by reloading. */
  private async persist(write: () => Promise<void>): Promise<void> {
    try {
      await write();
    } catch (error) {
      await this.reload().catch(() => undefined);
      throw error;
    }
  }

  private set(snapshot: StoreSnapshot) {
    this.snapshot = snapshot;
    this.listeners.forEach((l) => l());
  }

  private current(): AppData {
    return this.snapshot.status === "ready" ? this.snapshot.data : EMPTY_APP_DATA;
  }

  private mutate(change: (data: AppData) => AppData) {
    this.set({ status: "ready", data: change(this.current()) });
  }

  async saveProfile(profile: Profile) {
    this.mutate((d) => ({ ...d, profile }));
    await this.persist(() => this.repository.saveProfile(profile));
  }

  /** Insert or replace a session by id. */
  async upsertSession(session: Session) {
    this.mutate((d) => {
      const exists = d.sessions.some((s) => s.id === session.id);
      return {
        ...d,
        sessions: exists
          ? d.sessions.map((s) => (s.id === session.id ? session : s))
          : [...d.sessions, session],
      };
    });
    await this.persist(() => this.repository.upsertSession(session));
  }

  async deleteSession(id: string) {
    this.mutate((d) => ({ ...d, sessions: d.sessions.filter((s) => s.id !== id) }));
    await this.persist(() => this.repository.deleteSession(id));
  }

  async markExported(isoTimestamp: string) {
    this.mutate((d) => ({ ...d, lastExportedAt: isoTimestamp }));
    await this.persist(() => this.repository.setLastExportedAt(isoTimestamp));
  }

  async replaceData(next: Pick<AppData, "profile" | "sessions">) {
    this.mutate((d) => ({ ...d, profile: next.profile, sessions: next.sessions }));
    await this.persist(() => this.repository.replaceData(next));
  }
}
