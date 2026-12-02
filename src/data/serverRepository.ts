import {
  deleteSessionAction,
  loadDataAction,
  replaceDataAction,
  saveProfileAction,
  setLastExportedAtAction,
  upsertSessionAction,
} from "@/server/actions/data";
import type { AppData, Profile, Session } from "@/domain/types";
import type { Repository } from "./repository";

/** Signed-in repository: every call is a Server Action scoped to the session user. */
export class ServerRepository implements Repository {
  load(): Promise<AppData> {
    return loadDataAction();
  }

  saveProfile(profile: Profile): Promise<void> {
    return saveProfileAction(profile);
  }

  upsertSession(session: Session): Promise<void> {
    return upsertSessionAction(session);
  }

  deleteSession(id: string): Promise<void> {
    return deleteSessionAction(id);
  }

  setLastExportedAt(isoTimestamp: string): Promise<void> {
    return setLastExportedAtAction(isoTimestamp);
  }

  replaceData(data: Pick<AppData, "profile" | "sessions">): Promise<void> {
    return replaceDataAction(data);
  }
}
