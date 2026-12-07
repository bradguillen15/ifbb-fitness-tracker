import type { Db } from "@/db/client";
import { findUserById } from "@/server/data/users";
import { ForbiddenError } from "./errors";

/**
 * Role guard. The role is read from the database for the id of the authenticated
 * session, never from the JWT (which can be up to 15 minutes stale) or from input:
 * a revoked admin loses access on the next request.
 */
export async function assertAdmin(db: Db, userId: string | undefined | null): Promise<{ id: string }> {
  if (!userId) throw new ForbiddenError();
  const user = await findUserById(db, userId);
  if (user?.role !== "admin") throw new ForbiddenError();
  return { id: user.id };
}

/** Non-throwing variant for pages. */
export async function isAdmin(db: Db, userId: string | undefined | null): Promise<boolean> {
  try {
    await assertAdmin(db, userId);
    return true;
  } catch (error) {
    if (error instanceof ForbiddenError) return false;
    throw error;
  }
}
