import {
  deleteSessionAction,
  deleteWeightAction,
  loadDataAction,
  restoreSessionAction,
  saveProfileAction,
  saveWeightAction,
  upsertSessionAction,
} from "@/server/actions/data";
import type { AppData, BodyWeightEntry, ProfileDetails, Session } from "@/domain/types";
import type { Repository } from "./repository";

/** Signed-in repository: every call is a Server Action scoped to the session user. */
export class ServerRepository implements Repository {
  load(): Promise<AppData> {
    return loadDataAction();
  }

  saveProfile(profile: ProfileDetails): Promise<void> {
    return saveProfileAction(profile);
  }

  saveWeight(entry: BodyWeightEntry, replacesDate?: string): Promise<void> {
    return saveWeightAction({ entry, replacesDate });
  }

  deleteWeight(date: string): Promise<void> {
    return deleteWeightAction(date);
  }

  upsertSession(session: Session): Promise<void> {
    return upsertSessionAction(session);
  }

  restoreSession(session: Session): Promise<void> {
    return restoreSessionAction(session);
  }

  deleteSession(id: string): Promise<void> {
    return deleteSessionAction(id);
  }
}
