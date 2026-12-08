import { inviteCodeSchema } from "@/data/teamSchema";
import type { Db } from "@/db/client";
import { TeamsRepository } from "@/server/data/teamsRepository";
import { INVITE_ACCEPT_USER_RULE } from "@/server/security/rules";
import type { RateLimiter } from "@/server/security/rateLimit";
import { toTeamFailure, type TeamResult } from "./result";
import type { InvitePreview } from "@/server/data/teamsRepository";

/** Counts one invite attempt for the user; false once they are over the limit. */
async function withinLimit(limiter: RateLimiter, userId: string | undefined): Promise<boolean> {
  if (!userId) return true; // the repository answers "unauthenticated"
  return (await limiter.consume(`invite:user:${userId}`, INVITE_ACCEPT_USER_RULE)).allowed;
}

/** Accepts an invite, rate limited per user like sign-in. Expected failures come back as data. */
export async function acceptInviteLimited(
  db: Db,
  limiter: RateLimiter,
  userId: string | undefined,
  input: unknown,
): Promise<TeamResult<{ teamId: string }>> {
  try {
    const { code } = inviteCodeSchema.parse(input);
    if (!(await withinLimit(limiter, userId))) return { ok: false, error: "rate_limited" };
    return { ok: true, data: await new TeamsRepository(db, userId).acceptInvite(code) };
  } catch (error) {
    return toTeamFailure(error);
  }
}

/** Looks an invite up for the join page; it counts against the same limit, so codes cannot be probed. */
export async function previewInviteLimited(
  db: Db,
  limiter: RateLimiter,
  userId: string | undefined,
  code: string,
): Promise<TeamResult<InvitePreview>> {
  try {
    const parsed = inviteCodeSchema.parse({ code });
    if (!(await withinLimit(limiter, userId))) return { ok: false, error: "rate_limited" };
    return { ok: true, data: await new TeamsRepository(db, userId).previewInvite(parsed.code) };
  } catch (error) {
    return toTeamFailure(error);
  }
}
