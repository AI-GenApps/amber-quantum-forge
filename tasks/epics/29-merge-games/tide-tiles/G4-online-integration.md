---
epic: 29-merge-games
task: G4-online-integration
status: not-started
commit_scope: tide-tiles
depends_on: [B1, B2, B3]
estimate: L
owner: agent
---

# G4 — Sign-in, cloud save, daily leaderboard and account deletion UI (Tide Tiles)

## Goal

Wire `@web-games/arcade-online` into the app: sign-in with a Firebase guest, linking to Apple or Google, cloud save sync (merge on conflict with the core's
`validateSave`), submit the daily result (the moves via `core.encodeMoves`) and show the leaderboard, and in-app account deletion. Everything hides gracefully when the `VITE_*` environment is not
configured; offline play never waits on the network.

## Owned files

`apps-games/tide-tiles/src/**` (online wiring only), `apps-games/tide-tiles/test/**`, `apps-games/tide-tiles/e2e/**`, `apps-games/tide-tiles/.env.example`, `.agents/games/tide-tiles/**`

## Acceptance criteria

- Without `VITE_*` configuration no online UI is shown and nothing calls the network.
- With configuration (fake auth in dev and e2e only): guest sign-in, Apple or Google linking UI, cloud save sync and conflict handling, daily submit and leaderboard, and account deletion work against the dev API.
- Tests use a fake identity and fake fetch; no real Firebase project is created.
- `bun run --filter '@web-games/tide-tiles*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/tide-tiles/{milestone}/`; `.agents/games/tide-tiles/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/tide-tiles/G4/`
