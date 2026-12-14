"use server";

import { auth } from "@/auth";
import {
  createTeamSchema,
  createTeamSessionSchema,
  invitationRefSchema,
  linkSessionSchema,
  linkableQuerySchema,
  setMemberRoleSchema,
  teamIdSchema,
  teamMemberSchema,
  teamSessionRefSchema,
  unlinkSessionSchema,
} from "@/data/teamSchema";
import { getDb } from "@/db/client";
import { TeamsRepository, type LinkableTeamSession, type SessionTeamLink } from "@/server/data/teamsRepository";
import { toTeamFailure, type TeamResult } from "@/server/teams/result";
import { inviteMemberLimited } from "@/server/teams/inviteLimit";
import { DbRateLimiter } from "@/server/security/rateLimit";

/**
 * Server Actions of the teams feature. The caller is identified by the Auth.js session only;
 * TeamsRepository then checks membership or leadership in the database on every call, so no
 * argument (team id, user id) grants anything by itself.
 */
async function run<T>(operation: (repository: TeamsRepository) => Promise<T>): Promise<TeamResult<T>> {
  const session = await auth();
  try {
    return { ok: true, data: await operation(new TeamsRepository(getDb(), session?.user?.id)) };
  } catch (error) {
    return toTeamFailure(error);
  }
}

export async function createTeamAction(input: unknown) {
  return run(async (repository) => repository.createTeam(createTeamSchema.parse(input)));
}

export async function inviteMemberAction(input: unknown) {
  const session = await auth();
  const db = getDb();
  return inviteMemberLimited(db, new DbRateLimiter(db), session?.user?.id, input);
}

export async function cancelInvitationAction(input: unknown) {
  return run(async (repository) => {
    const { teamId, userId } = teamMemberSchema.parse(input);
    return repository.cancelInvitation(teamId, userId);
  });
}

export async function acceptInvitationAction(input: unknown) {
  return run(async (repository) => repository.acceptInvitation(invitationRefSchema.parse(input).teamId));
}

export async function declineInvitationAction(input: unknown) {
  return run(async (repository) => repository.declineInvitation(invitationRefSchema.parse(input).teamId));
}

export async function removeMemberAction(input: unknown) {
  return run(async (repository) => {
    const { teamId, userId } = teamMemberSchema.parse(input);
    return repository.removeMember(teamId, userId);
  });
}

export async function setMemberRoleAction(input: unknown) {
  return run(async (repository) => {
    const { teamId, userId, role } = setMemberRoleSchema.parse(input);
    return repository.setMemberRole(teamId, userId, role);
  });
}

export async function transferLeadershipAction(input: unknown) {
  return run(async (repository) => {
    const { teamId, userId } = teamMemberSchema.parse(input);
    return repository.transferLeadership(teamId, userId);
  });
}

export async function leaveTeamAction(input: unknown) {
  return run(async (repository) => repository.leaveTeam(teamIdSchema.parse(input).teamId));
}

export async function createTeamSessionAction(input: unknown) {
  return run(async (repository) => repository.createTeamSession(createTeamSessionSchema.parse(input)));
}

export async function deleteTeamSessionAction(input: unknown) {
  return run(async (repository) => {
    const { teamId, teamSessionId } = teamSessionRefSchema.parse(input);
    return repository.deleteTeamSession(teamId, teamSessionId);
  });
}

export async function linkSessionAction(input: unknown) {
  return run(async (repository) => {
    const { sessionId, teamSessionId } = linkSessionSchema.parse(input);
    return repository.linkSession(sessionId, teamSessionId);
  });
}

export async function unlinkSessionAction(input: unknown) {
  return run(async (repository) => repository.unlinkSession(unlinkSessionSchema.parse(input).sessionId));
}

export async function listLinkableTeamSessionsAction(
  input: unknown,
): Promise<TeamResult<{ hasTeams: boolean; sessions: LinkableTeamSession[] }>> {
  return run(async (repository) => {
    const { date } = linkableQuerySchema.parse(input);
    return repository.listLinkableTeamSessions(date);
  });
}

export async function listMySessionTeamLinksAction(): Promise<TeamResult<SessionTeamLink[]>> {
  return run(async (repository) => repository.listMySessionTeamLinks());
}
