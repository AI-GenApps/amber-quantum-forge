---
epic: 29-merge-games
task: G4-online-integration
status: not-started
commit_scope: merge-trails
depends_on: [B1, B2, B3]
estimate: L
owner: agent
---

# G4 — Sign-in, cloud save, daily leaderboard and account deletion UI (Merge Trails)

## Goal

Wire `@web-games/arcade-online` into the app: sign-in with a Firebase guest, linking to Apple or Google, cloud save sync (merge on conflict with the core's
`validateSave`), submit the daily result (the moves via `core.encodeMoves`) and show the leaderboard, and in-app account deletion. Everything hides gracefully when the `VITE_*` environment is not
configured; offline play never waits on the network.

## Owned files

`apps-games/merge-trails/src/**` (online wiring only), `apps-games/merge-trails/test/**`, `apps-games/merge-trails/e2e/**`, `apps-games/merge-trails/.env.example`, `.agents/games/merge-trails/**`

## Acceptance criteria

- Without `VITE_*` configuration no online UI is shown and nothing calls the network.
- With configuration (fake auth in dev and e2e only): guest sign-in, Apple or Google linking UI, cloud save sync and conflict handling, daily submit and leaderboard, and account deletion work against the dev API.
- Tests use a fake identity and fake fetch; no real Firebase project is created.
- `bun run --filter '@web-games/merge-trails*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/merge-trails/{milestone}/`; `.agents/games/merge-trails/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/merge-trails/G4/`
