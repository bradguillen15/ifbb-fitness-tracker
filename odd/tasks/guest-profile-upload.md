# Guest profile upload on sign-up

## Objective
When a guest signs up (Google or email) and uploads their browser data, the account ends up with the guest's full data, including the profile.

## Problem
The guest upload (`GuestDataPrompt` -> `uploadGuestDataAction` -> `DbRepository.uploadGuestData`) sends only sessions and body weights. The guest profile (sex, main category) is never sent. A new account (Google or email) has `profile: null`, so after the upload the app asks for the profile again and the data looks unmigrated.

## Scope
- Include the guest profile (sex, mainCategory) in the upload payload.
- Server applies it only to fields the account does not have yet (never overwrites an existing account profile; never changes the account name).
- Unit tests for the repository behavior; e2e: guest logs a session, signs up, uploads, and lands with profile and session intact (no profile setup form). Google itself is not e2e-testable (real OAuth); the shared code path is.

## Constraints
- Keep the existing dedupe semantics. No schema migration expected.

## TDD
Mode: off (no configuration). Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build`.

## Tasks
- [x] T1 Upload guest profile, apply only missing fields, unit + e2e tests. Route: delegated writer (action, repository, prompt, tests, e2e).

## Acceptance criteria
- A new account with no profile receives the guest's sex and category on upload.
- An account with a profile keeps it unchanged.
- All checks pass.

## Progress
- T1 done in 4ce1a85 (route: delegated writer). Checks: lint, typecheck, test (111 passed), test:e2e (19 passed), build: all pass.
- Decisions: profile is optional/nullable in the payload; server applies `coalesce(users.col, guest value)` per column in the same batch (never overwrites, name untouched); prompt still appears only when sessions are pending (profile and weights ride along).

## Next step
Review and delivery (push/PR) by the user.
