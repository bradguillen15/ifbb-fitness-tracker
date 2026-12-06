# Security audit and SOLID/KISS/DRY review (2026-12-05)

## Objective
Close the actionable findings from the 2026-12-05 security audit and code review, and record the rest as documented follow-ups, delivered as one PR.

## Problem
Audit found a session that survives Google account takeover (pre-registration attack), a race that lets parallel sign-ins bypass the throttle, a character-vs-byte password limit, a fixed-cost dummy hash, spoofable IP extraction off-Vercel, and CI secrets exposed to dependency install scripts. Review found duplicated limits/enums/UI, dead code, a UI that parses exercise ids, and repositories that disagree on session normalization (Liskov).

## Scope
Security: S1 invalidate sessions on Google link (`auth_version`), S2 consume throttle before bcrypt, S3 IP extraction prefers `x-vercel-forwarded-for`, S4 password byte limit + dummy hash from configured rounds, S5 guest upload caps named and ids deduped, S6 CI deploy secrets scoped to deploy steps.
Refactor: R1 shared `domain/limits.ts` + enums from domain, R2 reuse `SexPicker`, R3 remove dead code / over-exports, R4 resolve exercise category via catalog, R5 shared `normalizeSession` for both repositories.
Docs: `docs/security-audit-2026-12-05.md` with all findings, status, and deferred items.

## Constraints
- Single PR (user request). Branch `chore/security-audit-and-refactor`.
- New migration must be applied to Turso production by the user.
- Behavior-preserving refactors; no rewrites.

## TDD
Mode: off (no configuration). Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

## Delivery
Forecast ~600-800 authored lines; strategy single-pr (user asked for one PR). RDD off (global).

## Tasks
- [x] T1 Security fixes S1-S6 with unit tests. Route: delegated writer (many files).
- [x] T2 Refactors R1-R5 with tests. Route: delegated writer (many files).
- [x] T3 Audit report doc (`docs/security-audit-2026-12-05.md`). Route: inline.

## Acceptance criteria
- After Google linking an account that had a password, existing JWTs for it are rejected at the next recheck.
- Parallel failed sign-ins never exceed the email limit.
- Limits/enums have a single source of truth; no dead exports listed in review.
- All checks pass.

## Progress
- Audit + review done (findings in conversation, 2026-12-05).
- T1 done (route: delegated writer). Commits: S1 e6a8fec (`auth_version`, migration `drizzle/0004_auth_version.sql`, plain ADD COLUMN), S2 bf6ae49, S3 fc1aef2, S4 dabca20, S5 bf25a34, S6 0f4895d. Checks: `pnpm lint` clean, `pnpm typecheck` clean, `pnpm test` 18 files / 102 tests passed, `pnpm build` succeeded.
  - S2 decision: both email and IP keys are consumed before bcrypt (atomic upsert), blocked returns null early. Success resets the email key only; successful sign-ins now also count against the IP key (limit 20/15 min). `isBlocked` removed from the `RateLimiter` port.
  - S1: recheck treats a missing `token.authVersion` as 0 via `isAuthVersionCurrent` (`src/server/auth/session.ts`).
  - S4: byte limit shared as `passwordSchema` in `password.ts`; dummy hash memoized with `resolveBcryptRounds(process.env)`.
  - S5: caps live in `dbRepository.ts` (a "use server" file may only export async functions); weights deduped by date, sessions by id, last wins.
  - S6: Vercel secrets moved to the pull/build/deploy steps; Turso secrets were already step-scoped.
- T2 done (route: delegated writer). Commits: R1 1ef8d92, R4 26598ba, R2 2b11891, R3 2aab20d, R5 bd399f9. Checks: `pnpm lint` clean, `pnpm typecheck` clean, `pnpm test` 18 files / 108 tests passed, `pnpm build` succeeded.
  - R1: server body-weight range left at positive..500 (UI 20..400 now from `MIN/MAX_BODY_WEIGHT_KG`); tightening the server could make existing localStorage data fail parsing. `db/schema.ts` enums untouched (drizzle needs a mutable tuple).
  - R3: `findExercise` kept (used by R4); removed `CATEGORY_TEXT_COLORS`; un-exported `CatalogStore`/`CatalogSnapshot`.
  - R5 behavior change: `LocalStorageRepository.upsertSession` now recomputes totals and backfills body weight for new sessions, like the DB.

## Next step
T3.

## Final verification (2026-12-05)
pnpm lint clean; pnpm typecheck clean; pnpm test 108 passed; pnpm test:e2e 18 passed; pnpm build ok (writer run). Delivered as one PR. Deferred findings listed in the audit report.
