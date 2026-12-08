# PWA, teams and exercise photos (2026-12-07)

## Objective
Deliver three improvements in one PR (`feat/pwa-and-teams`), one or more Conventional Commits per task.

## Problem and why
- The app has a manifest and icons but no service worker: no offline fallback and no iOS install hint.
- Competitors train together and want to compare reps: teams with a leader, team sessions and rankings.
- Exercises have no photos; the user wants per-exercise images they choose.

## Decisions (from the user)
- Anyone with an account can create a team (guests cannot: their data lives in the browser).
- The leader invites and removes members and is the only one who creates team sessions. Members join by invite + accept (privacy: members see each other's reps). The leader must hand over leadership before leaving.
- A team session is a gathering (date, category, optional name) with no reps of its own. Each member registers their own individual session as usual and may link it to an open team session whose date matches (also afterwards).
- Attendance is optional. The team session detail and its ranking list only members who attended (linked a session).
- The overall team ranking uses each member's best session, filterable by category and sex. Ties broken by the category tiebreak exercise.
- RSVP is deferred.
- Exercise photos: the user picks the source. The app stores an optional https image URL and credit per exercise, editable by the admin. The copyright risk of arbitrary web images was explained to the user.

## Constraints
- Next.js 16.4 with `cacheComponents`; read `node_modules/next/dist/docs/` before Next.js-specific code.
- UI copy through the es and en dictionaries; code and comments in English.
- Drizzle migrations generated with `pnpm db:generate`.
- No Co-Authored-By or AI attribution in commits.

## TDD
Mode: off (no configuration). Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build`.

## Delivery
Strategy: single PR with work-unit commits (user request). RDD: off (global). Route: delegated writer per task group (writer trigger: 2+ non-trivial files).
Forecast: well above 400 authored lines; the user explicitly chose a single PR.

## Tasks
- [ ] P1 PWA: `public/sw.js` (cache static shell, `/offline` fallback for navigations), registration component, `/offline` page, `/sw.js` headers, iOS install hint, e2e.
- [ ] T1 Teams schema + migration (`teams`, `team_members`, `team_invites`, `team_sessions`, `sessions.team_session_id`) and server repository with membership/leader guards, unit tests.
- [ ] T2 Teams UI: list my teams, create team, invite link/code, accept invite, remove member, transfer leadership, leave; nav entry; e2e.
- [ ] T3 Team sessions: leader creates; member links own session (form selector + later linking); detail shows attendees with reps per station and day ranking; e2e.
- [ ] T4 Team ranking: best session per member, filters by category and sex, tiebreak; unit tests for the ranking function; e2e.
- [ ] F1 Exercise photos: optional `image_url` + `image_credit` on exercises, admin form fields (https only), shown in the session form; tests.

## Progress
(none yet)

## Next step
P1.
