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
- [ ] H1 Two theme modes: resolver, no-flash script, `useTheme`, toggle, dictionaries, unit and e2e tests, `viewport.themeColor`.
- [ ] H2 Informative home; progress moves to Historial; unit and e2e tests updated; new e2e that the home shows no personal stats.
- [ ] H3 Home images: data module + unit test, `remotePatterns`, hero and section images with credits, e2e and build check.

## Progress
(none yet)
