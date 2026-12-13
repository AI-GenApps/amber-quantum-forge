---
epic: 29-merge-games
task: G3-offline-features
status: not-started
commit_scope: tide-tiles
depends_on: [tide-tiles/G2]
estimate: L
owner: agent
---

# G3 — Offline progression, save, daily board, settings, onboarding, audio and haptics (Tide Tiles)

## Goal

Everything that works offline: a versioned local save (kit save helpers, `core.validateSave`), statistics and best scores, settings (sound, music, haptics, reduced
motion, theme), onboarding and how to play, the daily board played offline (seeded from the UTC date with `core.dailySeed`; the result is queued for the leaderboard), audio (CC0 only) and haptics.
Modes: Classic run (endless), Daily Tide (seeded board, leaderboard).

## Owned files

`apps-games/tide-tiles/src/**`, `apps-games/tide-tiles/test/**`, `apps-games/tide-tiles/public/**`, `.agents/games/tide-tiles/**`

## Acceptance criteria

- A full game and the daily board are playable with no network; the save survives reload and migrates between versions.
- Settings, onboarding, statistics, audio (CC0, recorded in `assets-index.md`) and haptics work; bundle budgets are recorded.
- Tests cover save migration, the daily queue and settings.
- `bun run --filter '@web-games/tide-tiles*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/tide-tiles/{milestone}/`; `.agents/games/tide-tiles/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/tide-tiles/G3/`
