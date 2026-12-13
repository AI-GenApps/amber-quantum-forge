---
epic: 29-merge-games
task: G3-offline-features
status: not-started
commit_scope: merge-trails
depends_on: [merge-trails/G2]
estimate: L
owner: agent
---

# G3 — Offline progression, save, daily board, settings, onboarding, audio and haptics (Merge Trails)

## Goal

Everything that works offline: a versioned local save (kit save helpers, `core.validateSave`), statistics and best scores, settings (sound, music, haptics, reduced
motion, theme), onboarding and how to play, the daily board played offline (seeded from the UTC date with `core.dailySeed`; the result is queued for the leaderboard), audio (CC0 only) and haptics.
Modes: Campaign (40 levels), Endless, Daily Trail (seeded board, leaderboard).

## Owned files

`apps-games/merge-trails/src/**`, `apps-games/merge-trails/test/**`, `apps-games/merge-trails/public/**`, `.agents/games/merge-trails/**`

## Acceptance criteria

- A full game and the daily board are playable with no network; the save survives reload and migrates between versions.
- Settings, onboarding, statistics, audio (CC0, recorded in `assets-index.md`) and haptics work; bundle budgets are recorded.
- Tests cover save migration, the daily queue and settings.
- `bun run --filter '@web-games/merge-trails*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/merge-trails/{milestone}/`; `.agents/games/merge-trails/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/merge-trails/G3/`
