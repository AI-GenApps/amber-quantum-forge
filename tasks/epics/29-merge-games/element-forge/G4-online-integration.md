---
epic: 29-merge-games
task: G4-online-integration
status: done-pending-review
commit_scope: element-forge
depends_on: [B1, B2, B3]
estimate: L
owner: agent
---

# G4 — Sign-in, cloud save, daily leaderboard and account deletion UI (Element Forge)

## Goal

Wire `@web-games/arcade-online` into the app: sign-in with a Firebase guest, linking to Apple or Google, cloud save sync (merge on conflict with the core's
`validateSave`), submit the daily result (the moves via `core.encodeMoves`) and show the leaderboard, and in-app account deletion. Everything hides gracefully when the `VITE_*` environment is not
configured; offline play never waits on the network.

## Owned files

`apps-games/element-forge/src/**` (online wiring only), `apps-games/element-forge/test/**`, `apps-games/element-forge/e2e/**`, `apps-games/element-forge/.env.example`, `.agents/games/element-forge/**`

## Acceptance criteria

- Without `VITE_*` configuration no online UI is shown and nothing calls the network.
- With configuration (fake auth in dev and e2e only): guest sign-in, Apple or Google linking UI, cloud save sync and conflict handling, daily submit and leaderboard, and account deletion work against the dev API.
- Tests use a fake identity and fake fetch; no real Firebase project is created.
- `bun run --filter '@web-games/element-forge*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/element-forge/{milestone}/`; `.agents/games/element-forge/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/element-forge/G4/`
