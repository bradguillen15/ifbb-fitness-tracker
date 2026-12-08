/** The caller is not signed in. */
export class UnauthenticatedError extends Error {
  constructor() {
    super("Authentication required");
    this.name = "UnauthenticatedError";
  }
}

/** The caller is a member but the operation is reserved for the team leader. */
export class NotLeaderError extends Error {
  constructor() {
    super("Team leader role required");
    this.name = "NotLeaderError";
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
