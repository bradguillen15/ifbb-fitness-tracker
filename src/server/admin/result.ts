import { ZodError } from "zod";
import { NotFoundError } from "@/server/data/dbRepository";
import { CatalogConflictError, ForbiddenError, LastAdminError } from "./errors";

export type AdminErrorCode = "forbidden" | "invalid" | "not_found" | "last_admin" | "conflict";

/** What an admin Server Action returns: expected failures are data, so the client can explain them. */
export type AdminResult<T = void> = { ok: true; data: T } | { ok: false; error: AdminErrorCode };

/** Maps the expected failures to a code; anything else is a bug and is rethrown. */
export function toFailure(error: unknown): AdminResult<never> {
  if (error instanceof ForbiddenError) return { ok: false, error: "forbidden" };
  if (error instanceof ZodError) return { ok: false, error: "invalid" };
  if (error instanceof NotFoundError) return { ok: false, error: "not_found" };
  if (error instanceof LastAdminError) return { ok: false, error: "last_admin" };
  if (error instanceof CatalogConflictError) return { ok: false, error: "conflict" };
  throw error;
}
