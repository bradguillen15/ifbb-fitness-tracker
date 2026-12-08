import { ZodError } from "zod";
import { InvalidDataError, NotFoundError } from "@/server/data/dbRepository";
import { NotLeaderError, TeamConflictError, UnauthenticatedError, UserNotFoundError } from "./errors";

export type TeamErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "invalid"
  | "not_found"
  | "conflict"
  | "already_member"
  | "team_full"
  | "user_not_found"
  | "rate_limited";

/** What a team Server Action returns: expected failures are data, so the client can explain them. */
export type TeamResult<T = void> = { ok: true; data: T } | { ok: false; error: TeamErrorCode };

/** Maps the expected failures to a code; anything else is a bug and is rethrown. */
export function toTeamFailure(error: unknown): TeamResult<never> {
  if (error instanceof UnauthenticatedError) return { ok: false, error: "unauthenticated" };
  if (error instanceof NotLeaderError) return { ok: false, error: "forbidden" };
  if (error instanceof ZodError || error instanceof InvalidDataError) return { ok: false, error: "invalid" };
  if (error instanceof NotFoundError) return { ok: false, error: "not_found" };
  if (error instanceof TeamConflictError) return { ok: false, error: error.code };
  if (error instanceof UserNotFoundError) return { ok: false, error: "user_not_found" };
  throw error;
}
