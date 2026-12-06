# Security audit and code review — 2026-12-05

Scope: everything under `src/`, `next.config.ts`, `vercel.json`, `.github/workflows/`, `scripts/setup-production.sh` and the drizzle migrations. Reviewed for security and for SOLID / KISS / DRY.

## Summary

The security baseline is solid:

- Every server action derives the user id from `auth()`.
- Every query is scoped by `userId`.
- zod validates every boundary, and SQL is parameterized through drizzle.
- There is no `dangerouslySetInnerHTML`.
- The redirect targets are fixed.

The real gaps were in the auth lifecycle and in rate limiting. On the code side, the layering is healthy (`domain/` is pure and no component imports `db/`). Most problems were duplication.

## Security findings

| # | Severity | Finding | Status |
|---|----------|---------|--------|
| S1 | High | A pre-registered (unverified) password account kept its JWT after the real owner linked Google. The recheck only tested that the user row exists. | **Fixed.** New `users.auth_version` column (migration `0004`). It is bumped when Google linking removes a password, and the `jwt` recheck rejects stale tokens within 15 minutes. |
| S2 | Medium | Sign-in throttle was check-then-act around the slow bcrypt compare, so parallel requests bypassed the limit. | **Fixed.** The atomic `consume()` runs before the compare, and `isBlocked` was removed from the port. |
| S3 | Medium | Client IP came from the first `x-forwarded-for` entry, which is spoofable off-Vercel. | **Fixed.** The code now prefers `x-vercel-forwarded-for`, then `x-real-ip`. |
| S4 | Low | `max(72)` counted characters, but bcrypt truncates at 72 bytes. The dummy hash was fixed at cost 10. | **Fixed.** One shared byte-limited `passwordSchema`. The dummy hash uses the configured rounds. |
| S5 | Low | Guest upload caps were magic numbers, and duplicate ids failed the batch. | **Fixed.** The caps are named constants, and ids are deduped (last wins). |
| S6 | Low | Deploy secrets were set at job level, so they were readable by `pnpm install` postinstall scripts. | **Fixed.** The env is scoped to the deploy steps. |
| D1 | Medium | A per-email lockout (5 per 15 minutes from any IP) lets anyone lock a user out. | Deferred: tradeoff. Consider keying on email plus IP, or progressive delay. |
| D2 | Medium | Account enumeration at sign-up ("Ya existe una cuenta…"). | Deferred: needs email verification. Bounded by 5 per hour per IP. |
| D3 | Medium | The CSP has no `script-src` and `style-src`. | Deferred: a nonce CSP needs a proxy and dynamic rendering, which conflicts with `cacheComponents`. No XSS sink found. |
| D4 | Low | Theoretical race between the ownership check and the batch in `upsertSession`. It requires guessing a foreign UUID. | Deferred. |
| D5 | Low | `rate_limits` rows are never purged. | Deferred: add a scheduled purge of expired windows. |
| D6 | Low | Google accounts are linked by email, not by the Google `sub`. Google sign-in silently removes the password. | Deferred: store the `sub` and notify the user. |
| D7 | Low | Actions are pinned by tag, not SHA. `setup-production.sh` mints a non-expiring Turso token. | Deferred. |

## Code review findings

| # | Principle | Finding | Status |
|---|-----------|---------|--------|
| R1 | DRY | Rep, weight and body-weight limits, and the category and sex enums, were redefined in the schema, forms and server catalog. | **Fixed.** `domain/limits.ts`, `CATEGORY_IDS` and `SEXES` are the single sources. |
| R2 | DRY | `SexPicker` was unused and its markup was copy-pasted into two screens. | **Fixed.** It is reused in both screens. |
| R3 | KISS | Dead exports (`CATEGORY_TEXT_COLORS`, internal catalog store types). | **Fixed.** |
| R4 | Leaky abstraction | `HomeScreen` parsed seed-format exercise ids (`split("-")[0]`). | **Fixed.** The category is now resolved through the catalog. |
| R5 | Liskov | The local repository stored client totals as given, while the database repository recomputed them. | **Fixed.** Shared pure `normalizeSession`. |
| R6 | DRY | Login and Register duplicate the redirect effect, the pending/error state and the submit button. | Deferred. |
| R7 | Boundary | UI imports types from `server/` (`RegisterFieldErrors`), and `AuthUser` duplicates `AuthenticatedUser`. | Deferred. |
| R8 | Consistency | Silent `catch {}` blocks with mixed error copy. Typed errors thrown across the server-action boundary are flattened. | Deferred: return result objects, as `registerAction` does. |
| R9 | SRP | `SessionForm` (≈300 lines), `HomeScreen` (≈330 lines) and `dbRepository` (≈320 lines) mix concerns. | Deferred to the next time those files are touched. |

## Operational follow-up

- Apply migration `0004_auth_version` to Turso production (`pnpm db:migrate` with the production env).
- The server body-weight schema still accepts any positive value up to 500 kg, while the UI enforces 20–400. It was left as is so stored guest data never fails parsing.
