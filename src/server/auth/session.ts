/** True while a token issued for `tokenVersion` is still valid for a user row at `currentVersion`. Tokens minted before `auth_version` existed carry none and count as 0. */
export function isAuthVersionCurrent(tokenVersion: number | undefined, currentVersion: number): boolean {
  return (tokenVersion ?? 0) === currentVersion;
}
