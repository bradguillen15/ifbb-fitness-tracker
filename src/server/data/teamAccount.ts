import { and, eq, inArray, ne, asc } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Db } from "@/db/client";
import { sessions, teamInvites, teamMembers, teamSessions, teams } from "@/db/schema";

/**
 * Statements that detach one user's sessions from every team session of a team. They are
 * explicit (not only `ON DELETE SET NULL`) so the rule holds even if foreign keys were off.
 */
export function unlinkFromTeamStatements(db: Db, teamId: string, userId: string): BatchItem<"sqlite">[] {
  const teamSessionIds = db.select({ id: teamSessions.id }).from(teamSessions).where(eq(teamSessions.teamId, teamId));
  return [
    db
      .update(sessions)
      .set({ teamSessionId: null })
      .where(and(eq(sessions.userId, userId), inArray(sessions.teamSessionId, teamSessionIds))),
  ];
}

/** Deletes a team with its invites, sessions and memberships, and clears the links to its sessions. */
export function deleteTeamStatements(db: Db, teamId: string): BatchItem<"sqlite">[] {
  const teamSessionIds = db.select({ id: teamSessions.id }).from(teamSessions).where(eq(teamSessions.teamId, teamId));
  return [
    db.update(sessions).set({ teamSessionId: null }).where(inArray(sessions.teamSessionId, teamSessionIds)),
    db.delete(teamInvites).where(eq(teamInvites.teamId, teamId)),
    db.delete(teamSessions).where(eq(teamSessions.teamId, teamId)),
    db.delete(teamMembers).where(eq(teamMembers.teamId, teamId)),
    db.delete(teams).where(eq(teams.id, teamId)),
  ];
}

/**
 * Team cleanup for an account being deleted: a team the user leads moves to its longest-standing
 * member, or is deleted when the user is alone in it; then the user's memberships go.
 */
export async function accountDeletionTeamStatements(db: Db, userId: string): Promise<BatchItem<"sqlite">[]> {
  const led = await db
    .select({ teamId: teamMembers.teamId })
    .from(teamMembers)
    .where(and(eq(teamMembers.userId, userId), eq(teamMembers.role, "leader")));
  const statements: BatchItem<"sqlite">[] = [];
  for (const { teamId } of led) {
    const [heir] = await db
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), ne(teamMembers.userId, userId)))
      .orderBy(asc(teamMembers.joinedAt), asc(teamMembers.userId))
      .limit(1);
    if (heir) {
      statements.push(
        db
          .update(teamMembers)
          .set({ role: "leader" })
          .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, heir.userId))),
      );
    } else {
      statements.push(...deleteTeamStatements(db, teamId));
    }
  }
  statements.push(db.delete(teamMembers).where(eq(teamMembers.userId, userId)));
  return statements;
}
