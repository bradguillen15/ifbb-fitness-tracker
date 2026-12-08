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

/** The operation breaks a team rule (leader leaving, date mismatch when linking, full team...). */
export class TeamConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TeamConflictError";
  }
}

/** The invite code is unknown, expired or revoked. One error for all three: no oracle for guessers. */
export class InviteInvalidError extends Error {
  constructor() {
    super("Invite is not valid");
    this.name = "InviteInvalidError";
  }
}
