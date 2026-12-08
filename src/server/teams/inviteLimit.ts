import { inviteMemberSchema } from "@/data/teamSchema";
import type { Db } from "@/db/client";
import { TeamsRepository } from "@/server/data/teamsRepository";
import { INVITE_SEND_LEADER_RULE } from "@/server/security/rules";
import type { RateLimiter } from "@/server/security/rateLimit";
import { toTeamFailure, type TeamResult } from "./result";

/**
 * Invites a member by email, rate limited per signed-in leader: telling "no account with that
 * email" apart from success reveals which emails are registered, so the lookups are capped.
 * Expected failures come back as data.
 */
export async function inviteMemberLimited(
  db: Db,
  limiter: RateLimiter,
  userId: string | undefined,
  input: unknown,
): Promise<TeamResult> {
  try {
    const { teamId, email } = inviteMemberSchema.parse(input);
    // A guest is answered "unauthenticated" by the repository without touching the counter.
    if (userId && !(await limiter.consume(`invite:leader:${userId}`, INVITE_SEND_LEADER_RULE)).allowed) {
      return { ok: false, error: "rate_limited" };
    }
    await new TeamsRepository(db, userId).inviteMember(teamId, email);
    return { ok: true, data: undefined };
  } catch (error) {
    return toTeamFailure(error);
  }
}
