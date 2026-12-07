# App feedback (2026-12-06)

Supersedes the earlier "Guest profile upload" plan. That fix is T1 here.

## Objective
Address all of the user's 2026-12-06 feedback in one PR on `feat/app-feedback`, with one micro-commit per change.

## Feedback (user's words, summarized)
1. Home more informative, with links to the IFBB pages and their schedules.
2. PWA with a custom icon (chosen: option F, a gold kettlebell on the dark tile).
3. Add height.
4. Body weight as its own section with its own chart, with dated entries.
5. Light and dark mode.
6. English and Spanish.
7. Slight flicker on the "Continuar con Google" button.
8. Guest data not migrated on Google sign-up, plus delete account, with unit and e2e tests.
9. Are we well covered by unit and e2e tests?
10. What about the admin account? Is it tested? Decision 2026-12-06: build the admin panel in this PR.

## Findings that drive the tasks
- Guest upload never sent the profile, so new accounts stayed with `profile: null`.
- Google flicker: `/ingresar` and `/registro` prerender a Suspense fallback with `googleEnabled=false`. The button and divider appear when the dynamic part streams in, which causes a layout shift. Signed-in users also see the form briefly before the redirect effect runs.
- `users.height_cm` already exists and nothing reads it. `birth_date` is also unused.
- Body weight is entered with a date inside Perfil. There is no chart.
- Theme tokens live in `globals.css`. The app is dark only, with a few hardcoded hex values.
- Strings are inline Spanish literals across about 28 files. Dates use a custom Spanish formatter.
- The `admin` role exists, but there is no panel and no role checks. BRD RF-20 to RF-23 are still pending.
- IFBB has no event feed. Link to https://ifbbfitnesschallenge.com/events and the 2026 tentative calendar PDF.
- No PWA manifest or icons. `public/` is empty.

## Constraints
- Single PR (user decision). One Conventional Commit per change; tests and docs go with their behavior.
- The catalog change rule (BRD): catalog edits apply to new sessions, and recorded sessions keep their exercise and weight.
- Generated artifacts are in English. UI copy is Spanish until T9, then es and en.

## TDD
Mode: off (no configuration). Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build`.

## Delivery
- Strategy: single-pr (explicit user choice), with micro-commits.
- Forecast: about 2500–3500 authored lines.
- RDD: off (global).

## Tasks
- [x] T1 Guest upload carries sex and category, filling only empty account fields. Unit and e2e tests. Route: delegated writer. Commit 4ce1a85.
- [x] T2 Fix the Google button flicker and the signed-in form flash on `/ingresar` and `/registro`. Route: delegated writer.
- [x] T3 Height in the profile (Perfil and profile setup), in both repositories and in the guest upload. Route: delegated writer.
- [x] T4 Body weight as its own section: dated entries (add, edit, delete) and a body-weight chart. Route: delegated writer.
- [x] T5 Delete account (Perfil, with confirmation). Removes the user and their data; the guest can keep local data. Unit and e2e tests. Route: delegated writer.
- [x] T6 Admin panel (RF-20 to RF-23): admin-only route and nav entry, server-side role checks on every admin action. Edit, reorder, deactivate and create exercises with their men and women weights. Change the tie-break exercise. Grant and revoke admin. Unit and e2e tests, including that a non-admin is refused. Route: delegated writer.
- [x] T7 Informative home: what the Fitness Challenge is, the levels, and the official links (rules, levels, competition system, events calendar, 2026 calendar PDF). Route: delegated writer.
- [x] T8 PWA: manifest, kettlebell icon (F) at all sizes plus the apple touch icon, layout metadata. Route: delegated writer.
- [x] T9 Light and dark mode with a toggle, a no-flash script and the system default. Fix the hardcoded colors. Route: delegated writer.
- [x] T10 English and Spanish: a dictionary, a language switch, a persisted preference, and date formatting through Intl. Route: delegated writer.
- [x] T11 Fill the test gaps: `auth.ts` callbacks, `/api/catalog`, and e2e for editing and deleting a session. Route: delegated writer.

## Acceptance criteria
- Every item above is implemented and tested.
- All checks pass.
- One PR.

## Progress
- T1 done: 4ce1a85 (lint, typecheck, 111 unit tests, 19 e2e tests and the build pass).
- T2 done: 087654b. Form keeps its space but is invisible until googleEnabled is known and auth resolved (no layout shift; signed-in users never see it). Build-time detection rejected: the flag is intentionally per-request. e2e: layout stability + signed-in redirect. Lint, typecheck and targeted e2e pass
- T3 done: c14cba9 (limits, schema, types), 19f2b1f (repository), 6dc70e7 (guest upload), 21762d1 (Perfil input), 710d620, 4f86ba2 (e2e). Height is optional in Perfil only (not in ProfileSetupForm); saveProfile treats a missing heightCm as cleared; guest upload coalesces. Bounds 100-250 cm. Unit tests and targeted e2e pass.
- T4 done: domain helpers + tests (bodyWeight.ts, chart decimal test), PesoScreen at /peso, nav entry, Perfil now links to it, e2e. Weights still live in the profile (saveProfile); guests without a profile are sent to Perfil first. One weight per date (add on an existing date replaces). Chart ticks work for decimal kg as is (test added). Targeted e2e passes.
- T5 done: DbRepository.deleteAccount (explicit batch: results, sessions, weights, email rate-limit key, user; user id from auth() only), deleteAccountAction, DeleteAccountSection in Perfil with ConfirmDialog (signs out and returns home as guest; local guest data untouched), unit tests (own rows only, unknown user) and e2e (register, log session, delete, cannot sign in).
- T2-T5 verification: lint, typecheck, 125 unit tests, 24 e2e tests and the build pass. e2e now clears the register rate limit before each mobile test (the suite registers more than 5 accounts per hour per IP).
- T6 done (no schema change: exercises, `active` and tie-break were already in the DB, and station results already snapshot name and weight). Route `/admin`: guests redirect to `/ingresar`, non-admins get a 404, both decided on the server in a per-request gate. Every admin operation lives in `AdminRepository`, which re-reads the role from the DB first (never from the JWT or input); actions return typed failures. Circuits keep exactly 6 active stations (the data schema requires it), so "create + deactivate" is one atomic replace that keeps the station slot and the tie-break; the old row is parked at a non-positive order. Reorder uses a two-step update inside one batch (unique index). Revoking the last admin is one conditional UPDATE. New sessions now refuse deactivated exercises; existing sessions can still be edited. Commits: 74340fe (helpers), 1ad7953 (guard), 16de3ba (repository), 2336aad (new sessions), e6187ae (actions), cd27d52 (page), b341a96 (nav), 215042a (page fix), 576f125 (e2e). Lint, typecheck, 179 unit tests, 27 e2e tests, build and db:migrate pass.
- T7 done: `src/domain/ifbbLinks.ts` (12 official links, unit-tested: https, official host, unique), `HomeInfo` = `ChallengeIntro` (levels with oro/plata/bronce colors) + `OfficialLinks` (new tab, noopener noreferrer), shown under the user content in both the empty and full Home states. HomeScreen split (Stat, RegisterButton, BestMarks extracted; 340 to ~290 lines). e2e checks the section and the events href. Commits: e80ee27, 96f319d, c6a8d02.
- T8 done: source `src/app/icon.svg` (gold #e2b33c kettlebell on #0f1115 tile); `pnpm icons` (`scripts/generate-icons.ts`, sharp devDependency) writes `public/icons/icon-192|512|maskable-512.png`, `src/app/apple-icon.png` (180) and `src/app/favicon.ico` (32+48 PNG-in-ICO). Chosen over ImageResponse routes so the maskable variant and committed PNGs stay deterministic. `src/app/manifest.ts` (standalone, dark bg/theme), appleWebApp metadata in layout. No service worker (installability via manifest only). CSP has no img/manifest directives, so nothing to change. e2e in `e2e/pwa.spec.ts` (run by the desktop project).
- T9 done: `src/domain/theme.ts` (parse + resolve, unit-tested), `data-theme` on `<html>` (light/dark resolved; stored key `ifbb-theme`: system|light|dark). Inline no-flash script in the root layout head (`noFlashScript.ts`, tested against `resolveTheme`); the CSP has no script-src, so inline scripts run without a hash or nonce (a nonce would force dynamic rendering, which cacheComponents avoids); the layout stays static. `useTheme` (useSyncExternalStore) reacts to OS changes and storage events. `ThemeToggle` radio group in NavPanel. Light palette in globals.css (AA text); CATEGORY_COLORS now CSS vars; new --text-soft and --chart-guide; Toaster follows the resolved theme; viewport themeColor uses media queries (follows the OS, not the in-app choice). Manifest colors stay dark. e2e in `e2e/theme.spec.ts`. Lint, typecheck, 188 unit tests, 33 e2e tests and the build pass.
- T10 done: no i18n library. `src/i18n/es.ts` is the source of the shape (`Dictionary = typeof es`); `en.ts` is typed against it, so a missing key fails typecheck; a unit test also compares key sets and function arity. Parameterised copy is functions (plurals, word order). `src/domain/locale.ts` (`resolveLocale`): stored override (`ifbb-locale`) wins; else the first browser language that is es* or en* decides; only other languages give English; unknown or empty gives Spanish. `useI18n` (useSyncExternalStore, same pattern as the theme) returns `{ locale, t, setLocale }`; the server snapshot is Spanish. The root layout stays static (Spanish HTML); an inline script (`noFlashLangScript.ts`, tested against `resolveLocale`) sets `<html lang>` before paint. Tradeoff: on a hard load an English user can see Spanish copy until hydration, because the static HTML cannot know the language (reading cookies or headers would make the layout dynamic, which cacheComponents forbids). `LanguageToggle` radio group next to the theme toggle in NavPanel. `formatDateEs`/`MONTHS` replaced by `formatDate(iso, locale)` and `formatNumber` over `Intl` (es-ES, en-GB, UTC so the day never shifts); `formatWeight` takes locale and label. `CATEGORY_LABELS`, `RANGES[].label` and IFBB link copy moved to the dictionaries. Server register errors are now codes (`email_invalid`, `password_short`, `password_too_long`, `email_taken`, `too_many_attempts`) that the client translates. Left Spanish on purpose: PWA manifest and page metadata (static), exercise names and DB category names (domain data), the Credentials field labels in `auth.ts` (no default Auth.js form is used). Visible copy changes: decimals follow the locale (`64,5 kg` in Spanish) and "Se subió 1 sesión" (was "Se subieron 1 sesión"). e2e: Playwright locale is es-ES; `e2e/language.spec.ts`.
- T11 done: `createAuthCallbacks` (`src/server/auth/callbacks.ts`) extracted from `auth.ts` with the database access injected (behaviour unchanged) and unit-tested (sign-in stores id, role and authVersion; recheck rejects a stale authVersion, a deleted user and a missing subject; admin role propagates; legacy tokens count as version 0). `/api/catalog` route tests (shape, only active exercises, no cache headers, 503 on database failure and on an empty catalog). `e2e/sessions.spec.ts`: edit, reload, delete, undo and delete again, as guest and signed in. The Auth.js `CredentialsSignin` stack trace printed during e2e came from our own wrong-password tests (expected outcome logged as an error by Auth.js); a `logger.error` filter in `auth.ts` now skips it.

## Next step
Review and open the single PR.
