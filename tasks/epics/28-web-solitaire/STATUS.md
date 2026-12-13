# Epic 28 — Solitaire pack (full-fledged web game)

Status: in progress (M1 built, awaiting review)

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
| M1 | Scaffold packages, registry, CI, epic plan, knowledge base, brand and art direction ([M1](M1-scaffold-and-plan.md)) | agent | [x] built, awaiting review |
| M2 | Core rules, deals, solver, hints, scoring, daily generator ([M2](M2-core-rules-and-solver.md)) | agent | [ ] |
| M3 | Offline game app ([M3](M3-offline-game-app.md)) | agent | [ ] |
| M4 | Backend: routes, additive migration, sync, leaderboard, deletion ([M4](M4-backend.md)) | agent | [ ] |
| M5 | Online client ([M5](M5-online-client.md)) | agent | [ ] |
| M6 | Capacitor and release readiness ([M6](M6-capacitor-and-release.md)) | agent | [ ] |
| Art | Generated art and integration ([Art](Art-generated-art.md)) | agent (Codex subagent) | [ ] |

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
