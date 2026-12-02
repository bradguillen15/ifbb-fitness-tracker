import { LOCAL_DATABASE_URL, isLocalFileUrl } from "../config";

/**
 * The seed may only ever touch a local file database. Anything else, Turso
 * included, is rejected before a connection is opened.
 */
export function resolveLocalUrl(configured: string | undefined): string {
  const url = configured?.trim() || LOCAL_DATABASE_URL;

  if (!isLocalFileUrl(url)) {
    throw new Error(
      `Refusing to seed "${url}": the seed only runs against a local file: database. Remote databases are never seeded.`,
    );
  }

  return url;
}

/** Filesystem path behind a `file:` URL. */
export function localDatabasePath(url: string): string {
  return url.replace(/^file:/, "");
}
