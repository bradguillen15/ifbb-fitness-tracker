/** The caller is not an admin (or not signed in). */
export class ForbiddenError extends Error {
  constructor() {
    super("Admin role required");
    this.name = "ForbiddenError";
  }
}

/** Revoking this admin, or deleting their account, would leave the app without any admin. */
export class LastAdminError extends Error {
  constructor() {
    super("The last admin cannot be removed");
    this.name = "LastAdminError";
  }
}

/** The change would break a catalog invariant (e.g. a tie-break outside its category). */
export class CatalogConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CatalogConflictError";
  }
}
