# Epic 28 — Solitaire pack (full-fledged web game)

Status: built, awaiting owner QA (all milestones built; native builds, store accounts and live-backend checks are owner steps, see [`M6-owner-qa.md`](M6-owner-qa.md))

## Purpose

Build the **Solitaire pack** as a full web game on the shared kit: Klondike (draw 1 and draw 3), Spider
(1, 2 and 4 suits) and FreeCell, with daily deals and streaks, stats, stars and cosmetic unlocks,
onboarding, how-to-play, settings, audio, haptics, accessibility, responsive mobile and desktop,
Capacitor Android and iOS projects and store copy. Offline-first, with an optional online layer
(Firebase guest, Apple and Google linking, cloud save sync, daily leaderboard, account deletion) on the
live backend. No ads, no IAP, no analytics.

## Decisions (owner, 2026-12-13)

These are final. Do not reopen them.

| # | Decision |
|---|---|
| 1 | Variants: Klondike + Spider + FreeCell, all three full quality |
| 2 | Scope "full-fledged like chess": stats, daily deals with streaks, progression and cosmetic unlocks, onboarding, how-to-play, settings, audio, haptics, accessibility, responsive mobile and desktop, Capacitor Android and iOS projects, store copy. No ads, no IAP, no analytics |
| 3 | Offline-first with online support: fully playable with no network. Optional online: Firebase anonymous guest to Apple or Google linking (chess approach), cloud save sync, daily-deal leaderboard, account deletion |
| 4 | The owner tests against the live backend (Vercel project `mobile-games-backend`, `apps/web` hosts the Hono API at `/api/*`) after merge: server code is production-safe and any DB migration is additive only (new tables and indexes; never alter or drop existing objects) |
| 5 | Card faces, pips and court cards are drawn in code as SVG (original designs, readable corner indices). Generated art (Codex subagent) only for the app icon, card backs, table backdrops, key art, variant tiles, daily medallion and the store feature graphic |
| 6 | Brand name not chosen: M1 proposes three original names, uses the first through `apps-games/solitaire/src/brand.ts` and logs all three in `decisions-log.md` and `open-questions.md` (Q1) |
| 7 | Never copy the look, art, animations or text of any existing solitaire product; the win celebration is original. No stock or downloaded graphics; no text, logos or watermarks in generated art |

## Scope fence

Each milestone lists the files it owns in its own file. Shared wiring (`bun.lock`, `knip.json`,
`scripts/games`, `.github/workflows/web-games-ci.yml`, `tasks/STATUS.md`) belongs to M1; later milestones
make no dependency change (the scaffold already holds the full dependency set). If a milestone needs an
out-of-fence change it stops and reports the file and the change.

Never touch another game, `apps-games/web-kit`, chess files (copy and adapt into solitaire instead), the
main checkout, Vercel environment variables, remote databases (`db:push` or `db:migrate` against any
remote), or deploys. Never `--no-verify`, never force-push.

## Rules that apply to every milestone

- Core purity: `apps-games/solitaire-core/src` never mentions `window`, `document`, `Date.now`,
  `performance.now`, `Math.random` or `localStorage` (an architecture test scans for them); time and
  randomness are injected.
- TypeScript strict, no `any`, keep files short (the pre-commit hook runs `check:max-lines`).
- Fonts OFL with `OFL.txt`; audio CC0 only with source URL and SHA-256 recorded; graphics never from
  stock or downloads.
- Evidence (screenshots, logs) under `.agents/resources/2026-12-13/solitaire/<milestone>/`, committed,
  never in `/tmp`.
- The knowledge base `.agents/games/solitaire/` is updated in the same commit as any decision or number
  change.
- Pre-existing failures: the baseline of checks on untouched `origin/main` is recorded in M0 of the
  workflow; a failure in the baseline and unrelated to solitaire is not blocking. Anything new is.

## Tasks

| ID | Task | Owner | Status |
|---|---|---|---|
| M1 | Scaffold packages, registry, CI, epic plan, knowledge base, brand and art direction ([M1](M1-scaffold-and-plan.md)) | agent | [x] built |
| M2 | Core rules, deals, solver, hints, scoring, daily generator ([M2](M2-core-rules-and-solver.md)) | agent | [x] built |
| M3 | Offline game app ([M3](M3-offline-game-app.md)) | agent | [x] built |
| M4 | Backend: routes, additive migration, sync, leaderboard, deletion ([M4](M4-backend.md)) | agent | [x] built |
| M5 | Online client ([M5](M5-online-client.md)) | agent | [x] built |
| M6 | Capacitor and release readiness ([M6](M6-capacitor-and-release.md)) | agent | [x] built, awaiting owner QA |
| Art | Generated art and integration ([Art](Art-generated-art.md)) | agent (Codex subagent) | [x] built |

## M6 outcome (native packaging, brand assets, CI, store copy, docs)

- Capacitor `android` and `ios` projects committed (appId `app.w3dev.solitaire`, version 1.0 build 1),
  `bun run --filter @web-games/solitaire cap:sync` succeeds; icons and splash come from the accepted icon art
  (`resources/`, `brand:sources`, `brand:assets`); portrait on phones, landscape on tablets.
- CI: `solitaire_api` job (PostgreSQL service) added to `.github/workflows/web-games-ci.yml`; both path
  filters list `apps-games/solitaire/**`, `apps-games/solitaire-core/**`, `packages/api/src/games/solitaire/**`
  and `packages/db/src/schema-solitaire.ts` (no `apps/web/app/api/solitaire/**`: the API is mounted through
  the catch-all at `/api/games/solitaire`, so that folder never exists). The pinned list in
  `scripts/games/web-games-ci-workflow.test.ts` (outside M6's files) needs the two backend entries added in the
  same commit; until then that one test fails (Q13). With the two entries applied to a scratch copy of the test,
  all six tests pass.
- Store copy final in `.agents/games/solitaire/store-listing.md`, enforced by `test/release/storeListing.test.ts`;
  no-data audit, size budgets and knowledge-base tests under `apps-games/solitaire/test/release`.
- Docs: `docs-internal/gaming/solitaire.md`; owner checklist [`M6-owner-qa.md`](M6-owner-qa.md).
- Open for the owner: brand name (Q1), apply migration 0015 on deploy (Q12), Firebase apps and native
  credentials (Q6, Q14), store accounts and graphics (Q5, Q16), JDK 21 Android build and iOS build (Q18).
  Evidence: `.agents/resources/2026-12-13/solitaire/M6/`.

## Verification gate (every code milestone)

```
bun run --filter '@web-games/solitaire*' typecheck
bun run --filter '@web-games/solitaire*' test
bun run --filter '@web-games/solitaire' build
bun run --filter '@web-games/solitaire-core' build
bunx biome check apps-games/solitaire apps-games/solitaire-core scripts/games
bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts
bun install --frozen-lockfile
```

Baseline failures on `origin/main` unrelated to solitaire: `cd packages/api && bun test` (35 failures in
`src/games/chess/realtime/session.test.ts`: `vi.setSystemTime` missing under Bun, plus one 5 s timeout) and
`cd apps/web && bun run build` (needs `API_JWT_SECRET`).

## Evidence

`.agents/resources/2026-12-13/solitaire/<milestone>/`.
