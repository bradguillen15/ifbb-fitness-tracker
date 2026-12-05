# Feature: CI/CD and production deploy

## Objective
Every change is checked automatically, and `main` goes live on Vercel only after the e2e suite passes.

## Why
The app has no remote, no pipeline and no production environment. The pipeline follows the free-slot project.

## Scope
- CI (`ci.yml`): lint, typecheck, unit tests and build. Runs on pull requests and is reused by CD.
- CD (`cd.yml`): on push to `main`, CI, then e2e, then Turso migrations and catalog, then Vercel deploy.
- The deploy job stays off until the repository variable `DEPLOY_ENABLED` is `true`.
- `vercel.json` disables Vercel's own deploys of `main`, so the tests cannot be bypassed.

## Constraints
- Vercel Hobby + Turso free tier. Work stays on `main`.

## TDD
Mode: off (no configuration). Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`, all from a clean clone.

## Tasks
- [x] T1 CI and CD workflows, `vercel.json`, README. Route: inline (small config files). Commit 04762dd. All checks passed in a clean clone; not yet run on GitHub.
- [x] T2 Public GitHub repository created and `main` pushed. First CD run green (run 47451688046): checks and e2e passed, deploy skipped as intended.
- [x] T3 Turso database, Vercel project, keys (`scripts/setup-production.sh`) and first deploy. Live at https://ifbb-fitness-tracker.vercel.app (run 47537138811). Deploy needed Vercel CLI 68 for a project-scoped token. Commit 1c66df2.

## Engram mirror
Pending (memory saves were blocked by a hook this session).
