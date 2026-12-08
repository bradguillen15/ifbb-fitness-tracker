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
- [x] P1 PWA: `public/sw.js` (cache static shell, `/offline` fallback for navigations), registration component, `/offline` page, `/sw.js` headers, iOS install hint, e2e.
- [x] T1 Teams schema + migration (`teams`, `team_members`, `team_invites`, `team_sessions`, `sessions.team_session_id`) and server repository with membership/leader guards, unit tests.
- [x] T2 Teams UI: list my teams, create team, invite link/code, accept invite, remove member, transfer leadership, leave; nav entry; e2e.
- [x] T3 Team sessions: leader creates; member links own session (form selector + later linking); detail shows attendees with reps per station and day ranking; e2e.
- [x] T4 Team ranking: best session per member, filters by category and sex, tiebreak; unit tests for the ranking function; e2e.
- [x] F1 Exercise photos: optional `image_url` + `image_credit` on exercises, admin form fields (https only), shown in the session form; tests.

## Progress
- P1 done (5f091f4): `public/sw.js` (versioned cache `ifbb-static-v1`; precaches `/offline`, its `/_next/static` assets and icons; cache-first for `/_next/static` and `/icons`; network-first navigations with offline fallback; skips non-GET, cross-origin and `/api/`), `ServiceWorkerRegister` (production only, or `NEXT_PUBLIC_ENABLE_SW=1`; e2e runs `next build && next start`, so no flag needed), `/offline` page, `/sw.js` no-cache headers, iOS install hint (localStorage dismissal). Unit test for the iOS detection and e2e for headers, SW control and offline page.
- F1 done (8ed849f, 166e10e): `image_url`/`image_credit` columns (migration 0005), https-only zod validation, repository, admin form fields, `<img>` in the session form station card. The DB catalog omits empty photo fields so it still equals the static catalog. Unit and e2e tests added.
- T1 done (2533958): migration 0006 (`teams`, `team_members` PK team+user, `team_invites`, `team_sessions`, `sessions.team_session_id` ON DELETE SET NULL, hand-edited into the ALTER because drizzle-kit omits the action). `src/domain/teams.ts` (ranking, invite status, leave rules, link rule), `TeamsRepository` (membership checked on every read, leadership on every management call, non-members get "not found"), `teamAccount.ts` (team cleanup on account deletion: leader role passes to the longest-standing member, or the team is deleted when the leader is alone), invite acceptance rate limited per user (10 per 15 min, also on preview). Decisions: invite links are multi-use until they expire (7 days) or are revoked, creating a new link revokes the old one; removing or leaving unlinks that member's sessions from the team's sessions (history kept); editing a linked session's date unlinks it; the team category/sex are labels and default ranking filters, never restrictions; ranking uses all complete sessions of every member (linked or not) with an all/training/competition type filter; tie-break reps come from the category's current tie-break exercise (0 if missing); incomplete sessions are listed but unranked.
- T2 done (d8570dd): `/equipos` (my teams + create form with optional category pills and male/female/mixed toggle), `/equipos/[id]` (members, leader-only invite card with copy/regenerate/turn off, remove, make leader, leave), `/equipos/unirse/[code]` (preview + explicit accept), Server Actions in `src/server/actions/teams.ts` returning `TeamResult` codes, nav entry. Guests see a sign-in prompt. Dynamic routes made `usePathname()` in the shell block prerendering, so AppShell wraps the nav panel and drawer in `<Suspense>`. e2e (`e2e/teams.spec.ts`): guest prompt, create/invite/accept/remove with immediate access loss, leader handover before leaving, outsider and revoked link refused. The e2e DB helper now also clears the sign-in IP counters.
- T3 done (7b0bb98): team sessions card on the team page (list with attendance, leader-only create form and delete), detail page `/equipos/[id]/sesiones/[sessionId]` (attendees only, reps per station, ranking of the day, incomplete sessions listed unranked, "link my session" with unlink), session form selector (create mode, signed-in users; options are only the matching team sessions of my teams, loaded for the chosen date and category; the link is made right after the session is saved and a failed link only warns). A member has one session per team session (linking another replaces it). Decision: the selector is create-only; editing a linked session's date unlinks it. e2e: leader links from the form, member links later from the detail, ranking shows only the two attendees best first, unlink, non-member gets 404.
- T4 done (13cd3b7): ranking card on the team page. The server sends each member's best complete session per category and type (`reduceToGroupBests`, provably equivalent for every filter combination); filtering and ranking run on the client with `buildTeamRanking`. Filters: category pills (+ all), sex (all/male/female), type (all/training/competition); the team's own category and sex label are the starting filters. Extra unit tests for ties, tie-break, date, incomplete sessions and combined filters; e2e on seeded history covers every filter and the labelled-team defaults.
- Verification (T1-T4): lint, typecheck, test (290), build, test:e2e (52) all pass.
- Route: delegated writer (writer trigger).

## Next step
Open the PR (single PR, user's decision). Not done by the writer: Engram mirror of this document.
