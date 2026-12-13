import { z } from "zod";
import { isISODate } from "@/domain/dates";
import { MAX_TEAM_NAME_LENGTH } from "@/domain/limits";
import { ASSIGNABLE_ROLES } from "@/domain/teams";

const id = z.string().min(1).max(64);
/** Blank input means "no value". */
const blankToNull = (value: unknown) => (typeof value === "string" && value.trim() === "" ? null : value);
const isoDate = z.string().refine(isISODate, { message: "invalid date" });
const teamName = z.string().trim().min(1).max(MAX_TEAM_NAME_LENGTH);

export const createTeamSchema = z.object({
  name: teamName,
});
export type CreateTeamInput = z.infer<typeof createTeamSchema>;

export const teamIdSchema = z.object({ teamId: id });

/** The exact account email, normalized like sign-in does (trimmed, lower case). */
export const inviteMemberSchema = z.object({
  teamId: id,
  email: z.string().trim().toLowerCase().max(120).email(),
});

/** The invitee answers an invitation from their own list: it is identified by its team. */
export const invitationRefSchema = z.object({ teamId: id });

export const teamMemberSchema = z.object({ teamId: id, userId: id });

/** Appoint or dismiss a sub-leader. "leader" is not accepted: leadership only moves by a transfer. */
export const setMemberRoleSchema = z.object({ teamId: id, userId: id, role: z.enum(ASSIGNABLE_ROLES) });

export const createTeamSessionSchema = z.object({
  teamId: id,
  date: isoDate,
  name: z.preprocess(blankToNull, teamName.nullish()),
});
export type CreateTeamSessionInput = z.infer<typeof createTeamSessionSchema>;

export const teamSessionRefSchema = z.object({ teamId: id, teamSessionId: id });

export const linkSessionSchema = z.object({ sessionId: id, teamSessionId: id });
export const unlinkSessionSchema = z.object({ sessionId: id });

export const linkableQuerySchema = z.object({ date: isoDate });
