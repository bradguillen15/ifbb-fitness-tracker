# Home and theme tweaks (2026-12-07)

## Objective
Implement three follow-up requests on `feat/home-and-theme-tweaks`, one micro-commit per change.

## Feedback
- H1: only two theme modes (light, dark). Default dark. A stored "system" migrates to dark.
- H2: the home is purely informative. All user progress (stats, best marks, charts, empty state) moves to the top of Historial as a "Progress" summary.
- H3: more images on the home, from Unsplash only (hotlinked through `next/image`), each with a visible credit.

## Constraints
- Next.js 16.4 with `cacheComponents`: the root layout stays static.
- UI copy goes through the es and en dictionaries.
- Images: only Unsplash License photos, never copyrighted IFBB assets; no files downloaded into the repo.
- No Co-Authored-By or AI attribution in commits.

## TDD
Mode: off (no configuration). Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build`.

## Delivery
Strategy: single branch, micro-commits. RDD: off (global). Route: one delegated writer.

## Tasks
- [x] H1 Two theme modes: resolver, no-flash script, `useTheme`, toggle, dictionaries, unit and e2e tests, `viewport.themeColor`.
- [x] H2 Informative home; progress moves to Historial; unit and e2e tests updated; new e2e that the home shows no personal stats.
- [x] H3 Home images: data module + unit test, `remotePatterns`, hero and section images with credits, e2e and build check.

## Progress
- H1 done: `ThemePreference` is `light | dark`, default dark. `parseThemePreference` maps a stored `system` (and anything unknown) to dark, so no separate migration step is needed. `resolveTheme`, the OS listener and the matchMedia branch are gone; `useTheme` returns `{ theme, setTheme }`. The no-flash script only checks for `light`. `viewport.themeColor` is a single dark value (`#0F1115`): browser chrome cannot read the in-app choice, so a light choice keeps a dark address bar. e2e: default dark under both OS schemes, only Claro and Oscuro offered, system migrates, light persists. Commits: refactor(theme), feat(theme), test(e2e).
- H2 done: `HomeScreen` is informative only (intro with levels, "How it works" steps, official links and calendar, closing CTA to /registrar) and never reads user data. Progress moved to `ProgressSummary` at the top of Historial (container; reuses `Stat`, `BestMarks`, `LineChart`, moved to `components/historial`). The Historial category pills now filter both the progress and the list; the range select and exercise picker live in the summary. The guest banner and the register button moved to Historial too (`RegisterButton` is in `components/ui`, with a new `inline` placement). Saving a session now returns to /historial (was /). i18n: progress keys moved to `historial.progress.*`; home empty-state keys dropped (Historial has its own empty state); new `home.tagline`, `home.howItWorks`, `home.cta`. e2e: assertions moved to Historial; new tests for the home content and for no personal stats on the home for a signed-in user.
- H3 done: `src/domain/homeImages.ts` (4 Unsplash photos, sized `w=1600`, unit-tested: https, images.unsplash.com, author on unsplash.com, unique) hotlinked via `next/image` with `images.remotePatterns` (exact host, https, `/photo-*`). `HomeHero` (kettlebell, `preload`) and `HomeGallery` (3 lazy images), each with a `PhotoCredit` ("Foto: author / Unsplash", both linked); alt texts in es and en. The CSP has no img-src and the optimizer serves images same-origin, so no CSP change. Checked visually in dark desktop and light mobile. e2e: hero and gallery load through `/_next/image`, gallery is lazy, 4 credits.
