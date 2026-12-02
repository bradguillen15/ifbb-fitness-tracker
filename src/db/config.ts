/** Where the app stores its data. Decided only by environment variables. */
export interface DatabaseConfig {
  url: string;
  authToken: string | undefined;
}

export interface DatabaseEnv {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  NODE_ENV?: string;
}

export const LOCAL_DATABASE_URL = "file:./ifbb-local.db";

/**
 * `TURSO_DATABASE_URL` picks the target: `file:...` (local demo database) or
 * `libsql://...` (Turso, with `TURSO_AUTH_TOKEN`). Development falls back to the
 * local file; any other environment must configure it explicitly.
 */
export function resolveDatabaseConfig(env: DatabaseEnv): DatabaseConfig {
  const configured = env.TURSO_DATABASE_URL?.trim();
  const authToken = env.TURSO_AUTH_TOKEN?.trim() || undefined;

  if (configured) return { url: configured, authToken };
  if (env.NODE_ENV === "development") return { url: LOCAL_DATABASE_URL, authToken };

  throw new Error(
    "TURSO_DATABASE_URL is not set. Use file:./ifbb-local.db for local demo mode or a libsql:// URL for Turso.",
  );
}

export function isLocalFileUrl(url: string): boolean {
  return url.startsWith("file:");
}
