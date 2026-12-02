# Simpler sign-up, Google sign-in and security hardening

## Objective
Make account creation frictionless (email + password, or Google) and close the security gaps found in the 2026-12-02 review.

## Problem
Sign-up asks for name, username, sex and category before the user has logged anything. The username is redundant with the email. There is no social login. The review found no rate limiting, account enumeration at sign-up, no security headers, an unpinned host, and unbounded input strings.

## Why
Less friction at sign-up; the profile (sex, category) is only needed to log a session and is already collected by `ProfileSetupForm` for guests.

## Scope
- Sign-up form: email + password only. Drop `username` entirely. `name` defaults to the email local part (Google supplies the real name).
- `users.sex`, `users.main_category` and `users.password_hash` become nullable (Google-only users have no password). A signed-in user without sex or category gets `profile: null`, so `/registrar` shows `ProfileSetupForm`.
- Google sign-in via Auth.js Google provider, enabled only when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set. Links to an existing account by verified email.
- Security: rate limiting on sign-in and sign-up, generic sign-up responses where possible, timing-safe sign-in, security headers, `AUTH_URL` guidance, input length bounds.

## Constraints
- Work directly on `main` (user decision, 2026-12-02).
- Migration must also be applied to Turso production by the user (`pnpm db:migrate` with production env).
- Google OAuth client must be created by the user in Google Cloud Console.

## TDD
Mode: off (no configuration). Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`.

## Tasks
- [x] T1 Simplify sign-up to email + password; nullable profile columns; migration; profile collected on first session. Route: delegated writer (touches schema, migration, register server code, RegisterScreen, DbRepository, seeds, tests, e2e).
- [x] T2 Google sign-in (provider, user upsert by verified email, buttons on /ingresar and /registro). Route: delegated writer.
- [x] T3 Security hardening (rate limiting, timing-safe sign-in, headers, input bounds, trustHost/AUTH_URL). Route: delegated writer.

## Acceptance criteria
- A new account is created with only email + password and can log a session after picking sex and category.
- Google button appears only when configured; a Google user lands signed in with a DB user row.
- Repeated failed sign-ins and sign-ups are throttled.
- All checks pass.

## Progress
- Review done (findings in conversation, 2026-12-02).
- T1 done, commit 309b265 `feat(auth): sign up with email and password only`. Migration `drizzle/0002_signup_email_only.sql` (table rebuild, data copied; verified sessions survive with foreign_keys ON). Checks: pnpm lint clean; pnpm typecheck clean; pnpm test 73 passed; pnpm test:e2e 15 passed.
- T2 done, commit `feat(auth): sign in with Google` (see git log). Checks: pnpm lint clean; pnpm typecheck clean; pnpm test 79 passed; pnpm test:e2e 16 passed. Google button not exercised against real Google (no credentials).

- T3 done, commits 143ef29 `feat(auth): rate limit sign-in and sign-up, timing-safe sign-in, 7-day sessions`, 0031ad8 `feat(security): add security headers and document AUTH_URL`, a123be4 `fix(data): bound input lengths and numeric ranges`. Migration `drizzle/0003_rate_limits.sql` (creates `rate_limits`). Checks: pnpm lint clean; pnpm typecheck clean; pnpm test 94 passed; pnpm test:e2e 17 passed; pnpm build ok.
  - Decisions: sign-in counts failures only (5/15 min per email, 20/15 min per IP; email counter reset on success); sign-up counts well-formed attempts per IP (5/hour); malformed input not counted. Google linking nulls the existing passwordHash (pre-hijacking). jwt callback re-reads the user every 15 min and returns null if deleted (supported by Auth.js: cookie is cleared). Conservative CSP only (nonce CSP needs dynamic rendering, conflicts with cacheComponents). `trustHost` kept; production must set `AUTH_URL`.

## Follow-ups
- Email verification at sign-up (enumeration via the duplicate-email message is only mitigated by rate limiting; pre-hijacking is mitigated by the Google link rule).
- Nonce-based script CSP (requires dynamic rendering / proxy.ts).
- Distributed rate limiting if the app runs multi-region (the DB counter is per database, and the IP header is only trustworthy behind a proxy).

## Next step
Manual: apply migration 0003 to Turso production, set `AUTH_URL` in production.
