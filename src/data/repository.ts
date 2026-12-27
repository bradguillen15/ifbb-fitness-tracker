import type { AppData, BodyWeightEntry, ProfileDetails, Session } from "@/domain/types";

/**
 * Persistence boundary. Guests use localStorage; signed-in users use the
 * database through Server Actions. The UI never branches on which one it has.
 */
export interface Repository {
  load(): Promise<AppData>;
  /** Never touches the body weights: this copy may be older than the stored ones. */
  saveProfile(profile: ProfileDetails): Promise<void>;
  /** One weight per date. `replacesDate` is the entry's previous date when an edit moves it. */
  saveWeight(entry: BodyWeightEntry, replacesDate?: string): Promise<void>;
  deleteWeight(date: string): Promise<void>;
  upsertSession(session: Session): Promise<void>;
  /** Puts a deleted session back as it was, even if its exercises left the catalog since. */
  restoreSession(session: Session): Promise<void>;
  deleteSession(id: string): Promise<void>;
}
