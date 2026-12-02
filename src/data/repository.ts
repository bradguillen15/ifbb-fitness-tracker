import type { AppData, Profile, Session } from "@/domain/types";

/**
 * Persistence boundary. Guests use localStorage; signed-in users use the
 * database through Server Actions. The UI never branches on which one it has.
 */
export interface Repository {
  load(): Promise<AppData>;
  saveProfile(profile: Profile): Promise<void>;
  upsertSession(session: Session): Promise<void>;
  deleteSession(id: string): Promise<void>;
}
