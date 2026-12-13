# Team roles, session ranking filters and demo teams (2026-12-12)

## Objective
Teams without sex or category, rankings ordered by reps only and filterable by sex and category, sub-leaders who help the leader, no emails shown inside a team, and a local demo with teams to try every role.

## Problem and why
- A team is a mixed group of people: labelling it by sex or category is wrong. Those belong to each athlete and session.
- One leader cannot manage a team alone.
- Members must not see each other's email.
- `pnpm dev:local` already seeds demo users, but no teams, so the team roles cannot be tried by hand.

## Decisions
From the user:
- Teams have no sex and no category. Session rankings show both for every entry and can be filtered by both; only the reps decide the position.
- The leader can appoint sub-leaders, dismiss them, and hand over the leadership.
- Members see names only, never emails.
- Local demo with fake data, same approach as `mep-actas` (`dev:local`).

Derived (tell the user):
- Team sessions lose their category too: filtering one session's ranking by category only makes sense if people of different categories can attend it. A session links to a team session by date alone.
- "Only reps": no tie-break exercise and no date. Equal reps share the position (1, 1, 3); tied entries are listed by name.
- Positions are recomputed inside the filtered list.
- Sub-leaders invite, cancel invitations, create and delete team sessions, and remove plain members. They cannot remove the leader or another sub-leader, appoint or dismiss sub-leaders, or transfer the leadership.
- After a transfer the former leader becomes a plain member (as before).
- When a leader deletes their account, the longest-standing sub-leader inherits the team, else the longest-standing member.
- Pending invitations show name and date, without the email, to leader and sub-leaders alike.

## Constraints
- Teams are live in production (PR #4, deployed 2026-12-08). The migration must keep every team, member, invitation, team session and session link. `DROP TABLE` with foreign keys on would cascade; the libsql migrator turns them off, and a test must prove the data survives.
- Read `node_modules/next/dist/docs/` before Next.js-specific code. UI copy in es and en dictionaries; code in English.
- No AI attribution in commits.
- The e2e suite shares the base seed: demo teams are seeded only by the local scripts.

## TDD
Mode: off (no configuration). Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build`.

## Delivery
Branch `feat/team-roles-and-demo` from `origin/main`. Forecast: about 800 authored lines, one PR with work-unit commits (same choice as the previous feature). RDD: off (global).
Route: one delegated writer for R1-R4 (writer trigger), hands-on verification by the parent.

## Tasks
- [x] R1 Teams and team sessions without sex/category: schema, migration 0008, data-preserving migration test, repository, forms, link rule by date.
- [x] R2 Rankings by reps only, with sex and category shown and filterable, in the team session and in the team ranking.
- [x] R3 Sub-leaders: role, permissions, appoint/dismiss, transfer, UI; no emails in team data.
- [x] R4 Demo teams in `pnpm dev:local` / `pnpm db:reset`, README table of users and roles.
- [x] R5 Hands-on check of every role in the running demo.
- [x] R6 Member actions in a "⋯" menu, each confirmed in one sentence; crown and shield icons for leader and sub-leader instead of the words.

## Progress
- R1 done (f2d4028). Migration 0008 rebuilds `teams` and `team_sessions`; `src/db/migrate.test.ts` applies 0000-0007 with data and checks every row, link and foreign key action. `pnpm db:migrate` verified by hand on a temp `file:` database.
- R2 done (5aa49b1). Reps-only ranking, flat attendee list, category and sex filters in the day ranking.
- R3 done (80353e2). Sub-leader role and permissions as pure domain functions, enforced in the repository with role guards in the WHERE clauses; no emails in team payloads.
- R4 done (77b3fa4). Demo teams seeded only by `scripts/seed-local.ts` (`demoTeams` option); README section with users and roles.
- Checks after R4: `pnpm lint`, `pnpm typecheck`, `pnpm test` (326), `pnpm build`, `pnpm test:e2e` (56) all pass.
- R5 done (3a4ddc1). Checked `pnpm dev:local` on a database from 2026-12-05 as sub-leader, leader (390px) and member: controls per role, 1-1-3 tie, filters, no emails in page or payload. Found and fixed ranking cards too narrow at 1024px. Lint, typecheck, unit (326) and e2e (56) pass again.
- The remote libsql client also turns foreign keys off in `migrate()` (read in its source, not run against Turso).
- R6 done (user feedback after R5: the buttons were noise). Menu follows the ARIA menu button pattern; appointing and dismissing now also confirm. Lint, typecheck, unit (326) and e2e (56) pass; checked in the demo at desktop and 375px, menu stays on screen, no console errors.
- Engram mirror pending: the save was blocked by the session's auto mode.

## Next step
Merge authorized by the user once checks pass: push, PR to main, merge.
