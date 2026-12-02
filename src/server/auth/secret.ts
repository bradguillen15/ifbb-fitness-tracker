import { isLocalFileUrl } from "@/db/config";

/** Only ever used by `pnpm dev:local`; never valid for a deployed app. */
export const DEV_ONLY_AUTH_SECRET = "ifbb-dev-only-secret-not-for-production";

interface SecretEnv {
  AUTH_SECRET?: string;
  NEXTAUTH_SECRET?: string;
  NODE_ENV?: string;
  TURSO_DATABASE_URL?: string;
}

/**
 * `AUTH_SECRET` is required. The single exception is local development against
 * a `file:` database, where a fixed dev secret keeps `pnpm dev:local` zero-config.
 * Returns undefined otherwise so Auth.js raises its own missing-secret error at
 * request time (never at build time).
 */
export function resolveAuthSecret(env: SecretEnv): string | undefined {
  const configured = (env.AUTH_SECRET ?? env.NEXTAUTH_SECRET)?.trim();
  if (configured) return configured;

  const url = env.TURSO_DATABASE_URL?.trim();
  if (env.NODE_ENV === "development" && url && isLocalFileUrl(url)) {
    return DEV_ONLY_AUTH_SECRET;
  }
  return undefined;
}
