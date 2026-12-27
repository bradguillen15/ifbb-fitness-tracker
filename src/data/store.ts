import { editWeight, removeWeight } from "@/domain/bodyWeight";
import { EMPTY_APP_DATA, type AppData, type BodyWeightEntry, type ProfileDetails, type Session } from "@/domain/types";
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

  /**
   * Not optimistic: the profile forms remount when the stored profile changes, so publishing it
   * before the write succeeds would drop the typed values and the error message. A failure needs no
   * rollback for the same reason.
   */
  async saveProfile(profile: ProfileDetails) {
    await this.repository.saveProfile(profile);
    this.mutate((d) => ({ ...d, profile: { ...profile, bodyWeights: d.profile?.bodyWeights ?? [] } }));
  }

  /** Adds or replaces the weight of a date; `replacesDate` is its previous date when it moves. */
  async saveWeight(entry: BodyWeightEntry, replacesDate: string = entry.date) {
    this.mutateWeights((weights) => editWeight(weights, replacesDate, entry));
    await this.persist(() => this.repository.saveWeight(entry, replacesDate));
  }

  async deleteWeight(date: string) {
    this.mutateWeights((weights) => removeWeight(weights, date));
    await this.persist(() => this.repository.deleteWeight(date));
  }

  private mutateWeights(change: (weights: BodyWeightEntry[]) => BodyWeightEntry[]) {
    this.mutate((d) =>
      d.profile ? { ...d, profile: { ...d.profile, bodyWeights: change(d.profile.bodyWeights) } } : d,
    );
  }

  /** Insert or replace a session by id. */
  async upsertSession(session: Session) {
    this.putSession(session);
    await this.persist(() => this.repository.upsertSession(session));
  }

  /** Undo of a deletion. */
  async restoreSession(session: Session) {
    this.putSession(session);
    await this.persist(() => this.repository.restoreSession(session));
  }

  private putSession(session: Session) {
    this.mutate((d) => {
      const exists = d.sessions.some((s) => s.id === session.id);
      return {
        ...d,
        sessions: exists
          ? d.sessions.map((s) => (s.id === session.id ? session : s))
          : [...d.sessions, session],
      };
    });
  }

  async deleteSession(id: string) {
    this.mutate((d) => ({ ...d, sessions: d.sessions.filter((s) => s.id !== id) }));
    await this.persist(() => this.repository.deleteSession(id));
  }
}
