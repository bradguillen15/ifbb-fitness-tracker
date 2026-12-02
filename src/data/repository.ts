import type { AppData, Profile, Session } from "@/domain/types";

/**
 * Persistence boundary. The guest mode uses localStorage; a Turso-backed
 * implementation can be added later without touching the UI or domain.
 */
export interface Repository {
  load(): Promise<AppData>;
  saveProfile(profile: Profile): Promise<void>;
  upsertSession(session: Session): Promise<void>;
  deleteSession(id: string): Promise<void>;
  setLastExportedAt(isoTimestamp: string): Promise<void>;
  /** Replace profile and sessions (used by import); keeps lastExportedAt. */
  replaceData(data: Pick<AppData, "profile" | "sessions">): Promise<void>;
}
