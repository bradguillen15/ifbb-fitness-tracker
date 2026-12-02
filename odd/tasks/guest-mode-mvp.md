# Feature: Guest mode MVP slice

## Objective
First working slice of the IFBB Fitness Challenge tracker: an athlete can use the app without an account, log sessions, see progress charts and history, and export/import their data. Data lives in localStorage; the exercise catalog is served by the server.

## Why
Delivers real value with zero infrastructure (no DB, no auth) and forces a clean domain model that Turso/Drizzle and accounts will build on later.

## Scope (from docs/BRD.md)
- RF-06, RF-07, RF-08, RF-10, RF-11, RF-12 (session logging)
- RF-13 to RF-19 (home charts, selectors, deltas, personal bests, history)
- RF-24, RF-25, RF-27 (guest mode, JSON export/import, local-data warning)
- Minimal local profile: name, sex, main category, body weight (needed for RF-07 weights)
- Catalog served by the server (`/api/catalog`) from a static data file

Out of scope for this slice: accounts, Turso, Drizzle, admin panel, RF-01..RF-05, RF-09 (timer), RF-20..RF-23, RF-26.

## Constraints
- Next.js App Router + TypeScript, deployable on Vercel Hobby, zero cost.
- Approved design: option A, dark, mobile-first 390px (docs/design/*.dc.html), tokens in BRD.
- UI copy in Spanish (RNF-05); code, identifiers and comments in English.
- Sessions snapshot exercise name and weight at creation time (catalog changes don't alter history).
- Design-engineering review findings (Emil Kowalski skill) applied; see "Design review" below.

## Design review (applied in build)
1. Menu drawer: translateX(-100%)→0, 240ms cubic-bezier(0.32,0.72,0,1); backdrop opacity; exit faster (180ms); Escape closes; focus moves into drawer and back to trigger.
2. All pressables: `:active { transform: scale(0.97) }`, 160ms ease-out.
3. Hover styles gated behind `@media (hover: hover) and (pointer: fine)`.
4. Chart tooltip: opacity + scale(0.97) from bottom-center, 125ms ease-out; instant when moving between points; pointer scrubbing snaps to nearest point across the whole chart width (no 14px hit targets).
5. No line-draw animation on charts (seen on every visit).
6. Numbers (reps, totals, deltas) use `font-variant-numeric: tabular-nums`.
7. Rep input: select-all on focus, `enterkeyhint="next"`, Enter moves to next station; minus disabled at 0; no animation on value change.
8. Changing category with reps entered asks for confirmation instead of silently resetting.
9. Save is a real button; after saving, navigate to Home and show a toast.
10. Delete in history: immediate with an "Deshacer" toast instead of a confirm dialog.
11. History accordion: content fades in (opacity 150ms), no height animation.
12. `prefers-reduced-motion`: drawer and tooltip use opacity only.

## TDD
Mode: off (no project or session configuration). Ordinary checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` (Vitest, domain logic), `pnpm build`.

## Tasks
- [x] T1 Scaffold Next.js app, tooling (Vitest, scripts), design tokens, fonts. Route: delegated (writer trigger, 2+ files). Commit ab69c41
- [x] T2 (17c9799) Domain: types, catalog data + `/api/catalog`, stats (range filter, deltas, bests), localStorage repository, export/import schema (zod) with tests. Route: delegated
- [x] T3 (7b9b4a0) App shell: side menu drawer, guest banner, toasts. Route: delegated
- [x] T4 (9446e9d) Registrar sesión (create + edit). Route: delegated
- [x] T5 (4d6cf7d) Home with total and per-exercise charts. Route: delegated
- [x] T6 (1e9fe8a) Historial with expand, edit, delete + undo. Route: delegated
- [x] T7 (6a4ba7e) Perfil (local), Exportar, Importar pages + export reminder. Route: delegated

## Acceptance criteria
- Logging a full session on a 390px viewport takes under 1 minute.
- Home shows total chart (Todas colors by category, dashed link between level changes) and exercise chart, range selector default 3 months.
- History lists newest first, filter by category, edit and delete work.
- Export produces JSON that re-imports to the same state; invalid files are rejected with a clear message.
- All checks pass.

## Progress
- 2026-12-01: T1 ab69c41, T2 17c9799, T3 7b9b4a0, T4 9446e9d, T5 4d6cf7d, T6 1e9fe8a, T7 6a4ba7e. Checks: lint, typecheck, test (44 tests), build all pass. Route: delegated direct (single writer).
- 2026-12-01: repo initialized, BRD and designs committed (939f969). Branch: main (user choice).

## Next step
Manual review of the UI on a real phone; then push/PR under repository policy. Follow-ups: date filter in Historial (RF-19), Turso + accounts.
