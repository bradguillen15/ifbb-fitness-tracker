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
- [ ] T1 Security fixes S1-S6 with unit tests. Route: delegated writer (many files).
- [ ] T2 Refactors R1-R5 with tests. Route: delegated writer (many files).
- [ ] T3 Audit report doc. Route: inline.

## Acceptance criteria
- After Google linking an account that had a password, existing JWTs for it are rejected at the next recheck.
- Parallel failed sign-ins never exceed the email limit.
- Limits/enums have a single source of truth; no dead exports listed in review.
- All checks pass.

## Progress
- Audit + review done (findings in conversation, 2026-12-05).

## Next step
T1.
