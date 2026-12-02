# Feature: Accounts and database (local demo DB + Turso)

## Objective
Signed-in athletes store their profile, body-weight history and sessions in a database. The same code runs against a local SQLite file (demo mode, for manual testing and e2e) or against Turso online, selected only by environment, following the pattern used in the mep-actas project.

## Why
Cloud data must never be touched by local testing or e2e runs. A file-based libsql DB gives a disposable, seedable environment with identical code paths.

## Scope
- Drizzle ORM + `@libsql/client`, single client; `TURSO_DATABASE_URL` decides the target: `file:./ifbb-local.db` (demo) or `libsql://…` + `TURSO_AUTH_TOKEN` (Turso). Development falls back to the local file when unset; production without it throws.
- Schema per BRD data model: users (role competitor|admin, sex, main category, birth date, height), weight_entries, categories (tiebreak exercise), exercises (order, male/female kg, active), sessions (snapshot body weight + total, type, notes, complete), station_results (snapshot exercise name + weight). Migrations in `drizzle/`.
- Catalog moves to the DB (seeded from current static data); `/api/catalog` reads from the DB.
- Scripts: `dev:local` (seed local DB then `next dev` against it), `db:generate`, `db:migrate`, `db:seed`, `db:reset`. Seed refuses non-`file:` URLs. Seed is idempotent; demo users with a known password documented in README.
- Auth.js v5 credentials (email + password, bcrypt) with JWT sessions; role in token. Register, login, logout. Google provider and password recovery (RF-02) deferred.
- Signed-in users use a server repository (Server Actions) implementing the same repository contract as localStorage; guest mode unchanged.
- RF-26: after registering/logging in with local guest data present, offer to upload it.
- Each user only sees their own data (RNF-03): every query scoped by session user id.
- E2E: Playwright against the app started on a throwaway `file:` DB (`temp-e2e.db`), migrated and seeded in global setup and deleted in teardown. Core flows: guest log session; register; login with demo user, log session, see it in history; upload guest data.
- `.env.example`, `.gitignore` (`*.db*`), README "Desarrollo local".

Out of scope: admin panel UI (RF-20..23, next slice), Google login, password recovery, body-weight reminder.

## Constraints
- Code/identifiers/comments in English; UI copy in Spanish.
- Vercel Hobby + Turso free tier; no paid services.
- Keep domain pure (`src/domain`); data access behind the repository interface.

## TDD
Mode: off (no configuration). Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`.

## Tasks
- [x] T1 DB client, env resolution, Drizzle schema, migrations, config. Route: delegated Commit e9eb643.
- [x] T2 Seed (catalog + demo users + sample sessions), local-only guard, scripts, README/.env.example. Route: delegated Commit 8b54148.
- [x] T3 Catalog served from DB. Route: delegated Commit 7c3315a.
- [x] T4 Auth.js credentials: register, login, logout, route protection, menu states. Route: delegated Commit e3bad10.
- [x] T5 Server repository (profile, weights, sessions) wired into screens for signed-in users. Route: delegated Commit 34e5290.
- [x] T6 Upload guest data on sign-in (RF-26). Route: delegated Commit 10c1373.
- [x] T7 Playwright e2e on throwaway local DB. Route: delegated Commit 449e6d2.

## Acceptance criteria
- `pnpm dev:local` starts the app on a seeded local DB without any Turso credentials.
- Setting `TURSO_DATABASE_URL=libsql://…` + token uses Turso with no code changes.
- `pnpm test:e2e` never reads or writes the cloud DB and leaves no DB file behind.
- A user cannot read or modify another user's data.
- All checks pass.

## Progress
- 2026-12-01: T1-T7 implemented by one delegated writer (route: delegated, trigger: writer rule, 2+ non-trivial files). Verified: `pnpm lint`, `pnpm typecheck`, `pnpm test` (83 tests), `pnpm build` with no Turso env, `pnpm test:e2e` (8 tests on `temp-e2e.db`, no files left behind), `pnpm dev:local` serves `/api/catalog` from the seeded local DB.
- Deviations: no `proxy.ts` (every page works as guest; protection is in the Server Actions, which require the Auth.js session); `.env.example` could not be created (write denied by the environment), its content lives in the README; extra `db:catalog` script so a fresh Turso database gets the catalog without the demo seed; e2e uses `next build && next start` on port 3100.
- 2026-12-01: mapped mep-actas pattern (single libsql client, `file:` vs `libsql://`, `dev:local`, seed guard, e2e temp DB). Scope chosen by user: DB + accounts.

## Next step
Review and merge. Then the admin panel slice (RF-20..23), Google login and password recovery (RF-02), and a Turso smoke test with real credentials (never done in this slice).
