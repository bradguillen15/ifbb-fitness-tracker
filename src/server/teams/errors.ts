/** The caller is not signed in. */
export class UnauthenticatedError extends Error {
  constructor() {
    super("Authentication required");
    this.name = "UnauthenticatedError";
  }
}

/** The caller is a member, but their role in the team does not allow this operation. */
export class ForbiddenError extends Error {
  constructor() {
    super("Your role in the team does not allow this");
    this.name = "ForbiddenError";
  }
}

/** Why a team rule was broken; the client explains the specific ones. */
export type TeamConflictCode = "conflict" | "already_member" | "team_full";

/** The operation breaks a team rule (leader leaving, date mismatch when linking, full team...). */
export class TeamConflictError extends Error {
  constructor(
    message: string,
    readonly code: TeamConflictCode = "conflict",
  ) {
    super(message);
    this.name = "TeamConflictError";
  }
}

/** No account has the email the leader typed. Revealing it is the accepted tradeoff of inviting by email. */
export class UserNotFoundError extends Error {
  constructor() {
    super("No account with that email");
    this.name = "UserNotFoundError";
  }
}
