# Feature: Desktop layout + remove import/export

## Objective
1. The app works well on desktop web, not only on phones: a responsive layout that uses the wider screen.
2. Remove JSON import/export from the product for now. A future AI-assisted import will handle the many formats athletes use to keep their data.

## Why
- Athletes also review progress on a computer; the current layout is a 390px column centered on a big screen.
- A rigid JSON format doesn't match how people actually keep their data (spreadsheets, notes, photos). Shipping it now creates a contract we'd later replace.

## Scope
### Desktop layout (breakpoint ≥ 1024px; tablet 768–1023 keeps the mobile layout with a wider column)
- Persistent left sidebar (260–280px) with the same nav items and account actions; no hamburger, no drawer on desktop. Mobile keeps the drawer exactly as today.
- Content area max-width ~1120px, page padding 32px.
- Home: header row with title, category pills and range select on one line; total-reps card spans full width with a taller chart (~280px); exercise card and a personal-bests/summary card side by side below. Primary CTA "+ Registrar sesión" in the header (not a full-width bottom button).
- Registrar: two columns — left: fecha, tipo, categoría, notas, total and actions (sticky); right: the 6 stations.
- Historial: wider list; expanded detail shows the 6 stations in a 2- or 3-column grid; filters inline with the title.
- Perfil, Ingresar, Registro: centered card, max-width ~480px.
- Charts scale to container width (ResizeObserver or viewBox with preserveAspectRatio), ticks/labels readable; tooltip follows mouse with the existing snap-to-nearest behavior.
- Desktop now has real hover: hover states gated by `@media (hover: hover) and (pointer: fine)`; visible `:focus-visible` rings; keyboard navigation through sidebar and forms. No animation on keyboard-initiated actions.

### Remove import/export
- Remove `/exportar` and `/importar` routes, menu items, guest-banner "Exportar" link, export reminder (RF-27 reminder part) and the related code/tests that become unused (export file schema, download helper, reminder logic, `last_exported_at` with a migration).
- Guest banner keeps the local-data warning and points to "Crear cuenta" as the way to keep data safe.
- RF-26 (upload browser sessions to the account after sign-in) stays: it reads localStorage directly, not a file.
- Update docs/BRD.md: RF-25 moved to a future phase as "Importación asistida por IA desde distintos formatos"; RF-27 keeps only the warning.

Out of scope: AI import itself, admin panel.

## Constraints
- Same design tokens and type scale; desktop may use title 28–32px.
- Code/comments English, UI copy Spanish.
- Mobile behavior and e2e must remain green; add a desktop e2e project.

## TDD
Mode: off. Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`.

## Tasks
- [x] T1 Remove import/export (routes, menu, banner link, reminder, unused code/tests, migration, BRD update). Route: delegated (commit 9070358)
- [x] T2 Responsive app shell: persistent desktop sidebar, mobile drawer unchanged. Route: delegated (commit 4ad27e6)
- [x] T3 Responsive charts (container width). Route: delegated (commit 39ed09d)
- [x] T4 Desktop layouts: Home, Registrar, Historial, Perfil/auth pages. Route: delegated (commit 39ed09d)
- [x] T5 E2E desktop project (1440x900) + update mobile tests. Route: delegated (commit 5e08725)

## Acceptance criteria
- At 1440x900 the app shows a persistent sidebar and multi-column layouts; nothing is a stretched or tiny centered phone column.
- At 390x844 the app looks and behaves as before (minus import/export).
- No reference to export/import remains in UI, routes or menu.
- All checks pass.

## Progress
- 2026-12-02: requested by user.
- 2026-12-02: T1-T5 done by one delegated writer. T1 9070358; T2 4ad27e6; T3+T4 39ed09d (LineChart API change is used by Home, so grouped); T5 5e08725.
- Verification (all observed): pnpm lint clean; pnpm typecheck clean; pnpm test 12 files / 70 tests pass; pnpm build (no Turso env) ok; pnpm test:e2e 13 passed (mobile 8, desktop 5); no temp-e2e.db* left.
- Notes: charts measure container width (ResizeObserver) and lay out in real pixels; tooltip stays anchored to the snapped point. Home range select and CTA render twice (one hidden per breakpoint). Next keeps the previous route mounted but hidden, so e2e text queries must filter on visible.

## Next step
Review the result; push/PR is the user's call. Deferred: AI-assisted import (RF-25, Fase 2).
