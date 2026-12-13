# Tide Tiles — product

## Pitch

A 4x4 swipe-to-slide merge game where the sea fights back: every few swipes the tide rises and freezes the bottom of the board until you merge your way out.

## Owner decisions (2026-12-13, final)

| # | Decision (owner, final, do not re-ask) |
|---|---|
| O1 | Stack: web, like chess (Vite + Preact 11 + Capacitor 8 on `@web-games/kit`). Delivery: worktrees and a linear gh stack of PRs (base, then one PR per game). Agents merge nothing |
| O2 | v1 scope: full game plus sign-in like chess (Firebase guest, Apple/Google linking), cloud save sync, seeded daily board with a server-validated leaderboard (the server replays the move list with the game core), account deletion, privacy and support pages |
| O3 | No ads, no IAP, no analytics |
| O4 | Offline-first: fully playable with no network; the online UI hides gracefully without env configuration |
| O5 | Originality: do not copy the name, look, art, text or animations of any existing game or brand; never call anything "2048" or "Threes"; original palettes and original celebration effects |
| O6 | Art: Codex image generation first, OpenArt (executor-dezi MCP) as the fallback when Codex output is rejected; commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`; no stock or downloaded images; no text, logos or watermarks in generated art |
| O7 | Brand: three original store names are proposed; the working name lives only in `apps-games/tide-tiles/src/brand.ts`; the owner confirms the name at the approval gate |
| O8 | TestFlight upload only in mode `testflight` after the owner approves; in build mode nothing is uploaded and no Apple or Firebase resources are created |

## Rules (design of record, G1 may refine and must log any change in `decisions-log.md`)

1. Board 4x4. A swipe slides every tile as far as it can in that direction. Two equal tiles that collide merge into one tile of the next tier; a tile merges at most once per swipe.
2. After every legal swipe one new low-tier tile spawns on a random empty cell, drawn from the seeded RNG (the seed fully determines the game).
3. Tide: every 8 swipes the tide rises one row from the bottom (at most 2 rows). Tiles under water are frozen: they cannot move or merge and they block sliding.
4. Receding: merging a tile of tier >= 6 makes the tide recede one row and thaws the tiles of that row.
5. Game over when no legal move exists. A swipe that changes nothing is illegal (and never spawns a tile).

Core contract: every move is serialisable (`direction 0..3 (up, right, down, left)`); `applyMove` is pure; the game is fully
determined by `(seed, options, moves)`, which is what the server replays.

## Modes

Classic run (endless), Daily Tide (seeded board, leaderboard).

## Controls

Swipe or arrow keys or WASD; undo is not offered in daily mode.

## Daily board and leaderboard

One shared board per UTC day (seeded from `dailySeed(date)`); one score per player per day; the server replays the move list. The score is always computed by the server from the replay, never trusted from the client.
A result is accepted for today's UTC date and the day before.

## Look and feel

Palette and theme: Deep sea teal and coral; foam-white highlights; original tile tiers drawn as pebbles-to-shells of the sea (no numbers copied from any existing game; numerals only as accessibility labels).

Celebrations (merge pops, milestones, game over) are original effects drawn in code, not copies of any existing game.

## Accounts and data

Optional sign-in (Firebase guest, then Apple or Google). Cloud save sync and the daily leaderboard need it; everything else works
offline without it. Account deletion is available in the app and removes the profile, save and leaderboard rows. No ads, no analytics.
