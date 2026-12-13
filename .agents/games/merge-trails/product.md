# Merge Trails — product

## Pitch

A puzzle campaign of sliding merges: forty handcrafted levels with ice that cracks, stones that never move and locks that need the right key tile.

## Owner decisions (2026-12-13, final)

| # | Decision (owner, final, do not re-ask) |
|---|---|
| O1 | Stack: web, like chess (Vite + Preact 11 + Capacitor 8 on `@web-games/kit`). Delivery: worktrees and a linear gh stack of PRs (base, then one PR per game). Agents merge nothing |
| O2 | v1 scope: full game plus sign-in like chess (Firebase guest, Apple/Google linking), cloud save sync, seeded daily board with a server-validated leaderboard (the server replays the move list with the game core), account deletion, privacy and support pages |
| O3 | No ads, no IAP, no analytics |
| O4 | Offline-first: fully playable with no network; the online UI hides gracefully without env configuration |
| O5 | Originality: do not copy the name, look, art, text or animations of any existing game or brand; never call anything "2048" or "Threes"; original palettes and original celebration effects |
| O6 | Art: Codex image generation first, OpenArt (executor-dezi MCP) as the fallback when Codex output is rejected; commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`; no stock or downloaded images; no text, logos or watermarks in generated art |
| O7 | Brand: three original store names are proposed; the working name lives only in `apps-games/merge-trails/src/brand.ts`; the owner confirms the name at the approval gate |
| O8 | TestFlight upload only in mode `testflight` after the owner approves; in build mode nothing is uploaded and no Apple or Firebase resources are created |

## Rules (design of record, G1 may refine and must log any change in `decisions-log.md`)

1. Level-based sliding-merge puzzles on 4x4 and 5x5 boards with obstacles.
2. Ice: breaks when a merge happens next to it. Stones: immovable. Locks: opened when a key tile merges into them.
3. Goals per level: reach tier X, clear all ice, or reach a score within N moves; 1 to 3 stars per level.
4. 40 handcrafted levels, plus an endless mode and a seeded daily board.
5. A level is lost when no legal move exists or the move limit is exceeded.

Core contract: every move is serialisable (`direction 0..3 (up, right, down, left)`); `applyMove` is pure; the game is fully
determined by `(seed, options, moves)`, which is what the server replays.

## Modes

Campaign (40 levels), Endless, Daily Trail (seeded board, leaderboard).

## Controls

Swipe or arrow keys or WASD; undo and restart on levels (not in daily).

## Daily board and leaderboard

One shared obstacle board per UTC day; one score per player per day; the server replays the move list. The score is always computed by the server from the replay, never trusted from the client.
A result is accepted for today's UTC date and the day before.

## Look and feel

Palette and theme: Original forest green, frost blue and slate; a trail-map look with moss, ice and stone motifs (no numbers copied from any existing game).

Celebrations (merge pops, milestones, game over) are original effects drawn in code, not copies of any existing game.

## Accounts and data

Optional sign-in (Firebase guest, then Apple or Google). Cloud save sync and the daily leaderboard need it; everything else works
offline without it. Account deletion is available in the app and removes the profile, save and leaderboard rows. No ads, no analytics.
