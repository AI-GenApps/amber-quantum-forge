# Hex Hive — product

## Pitch

A swipe-merge game on a honeycomb: nineteen hexagonal cells, six slide directions, and a hive of tiles that grows from bee-sized to queen-sized.

## Owner decisions (2026-12-13, final)

| # | Decision (owner, final, do not re-ask) |
|---|---|
| O1 | Stack: web, like chess (Vite + Preact 11 + Capacitor 8 on `@web-games/kit`). Delivery: worktrees and a linear gh stack of PRs (base, then one PR per game). Agents merge nothing |
| O2 | v1 scope: full game plus sign-in like chess (Firebase guest, Apple/Google linking), cloud save sync, seeded daily board with a server-validated leaderboard (the server replays the move list with the game core), account deletion, privacy and support pages |
| O3 | No ads, no IAP, no analytics |
| O4 | Offline-first: fully playable with no network; the online UI hides gracefully without env configuration |
| O5 | Originality: do not copy the name, look, art, text or animations of any existing game or brand; never call anything "2048" or "Threes"; original palettes and original celebration effects |
| O6 | Art: Codex image generation first, OpenArt (executor-dezi MCP) as the fallback when Codex output is rejected; commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`; no stock or downloaded images; no text, logos or watermarks in generated art |
| O7 | Brand: three original store names are proposed; the working name lives only in `apps-games/hex-hive/src/brand.ts`; the owner confirms the name at the approval gate |
| O8 | TestFlight upload only in mode `testflight` after the owner approves; in build mode nothing is uploaded and no Apple or Firebase resources are created |

## Rules (final, implemented by `apps-games/hex-hive-core` in G1)

1. **Board.** A hexagon of radius 2: 19 cells in axial coordinates (q, r), flat-topped, so every cell has up to six neighbours (N, NE, SE, S, SW, NW). Cells are numbered 0..18 row by row (r from -2 to 2, q left to right); a state keeps its tiles in that order. Five lines of 3, 4, 5, 4 and 3 cells run along each direction.
2. **Directions.** Six slide directions, numbered clockwise from the upper right: `0 NE, 1 SE, 2 S, 3 SW, 4 NW, 5 N`. A move is exactly this number (one character in the encoded move list).
3. **Input.** A swipe is bucketed into six 60-degree sectors centred on the six directions (NE at -30 degrees on screen, then clockwise); a swipe exactly on a sector border goes to the sector clockwise of it, so a pure rightward swipe is SE and a pure leftward swipe is NW. `swipeDirection(dx, dy, minDistance)` in the core is the single implementation the app uses. Keyboard: `E` NE, `D` SE, `S` S, `A` SW, `Q` NW, `W` N (`directionForKey`).
4. **Slide.** Every tile moves as far as it can towards the edge the direction points at. Equal neighbouring tiles merge into one tile of the next tier, once per tile per move, starting at the front edge: three equal tiles in a line give the merged tile in front and the third behind it. Tiles of the highest tier (14) do not merge.
5. **Spawn.** After every legal move exactly one tile spawns on a random empty cell: tier 1 nine times in ten, tier 2 once in ten, both drawn from the seeded generator. A fresh board has three such tiles. A slide always leaves a hole, so a spawn cell always exists.
6. **Legal moves.** A swipe where nothing slides or merges is illegal (it costs nothing and is never recorded).
7. **Score.** Each merge scores `2 ** newTier` (two tier 1 tiles make tier 2 and score 4). The best number of a game (`bestOf`, the second leaderboard figure) is the highest tier reached.
8. **Win.** Making a tier 10 tile (the Queen) wins the hive once; play continues until the game is over. There is no other win.
9. **Game over.** When no direction slides or merges anything. The board is then full with no two equal neighbours.
10. **Undo.** Client-side only: 3 undos per game, each restores the exact earlier state including the random generator, so the same swipe spawns the same tile afterwards. Undone moves are not part of the replayed move list.

Tiers (values are `2 ** tier`, which merges conserve: the units on the board always equal the units ever spawned):

| Tier | Name | Tier | Name |
|---|---|---|---|
| 1 | Pollen | 8 | Drone |
| 2 | Nectar | 9 | Royal jelly |
| 3 | Wax | 10 | Queen (win) |
| 4 | Honey | 11 | Swarm |
| 5 | Comb | 12 | Hive |
| 6 | Larva | 13 | Apiary |
| 7 | Worker | 14 | Golden hive (highest) |

Core contract: `applyMove` is pure; the game is fully determined by `(seed, moves)` (no options), which is what the server replays. The core exports:
`core` (the full `GameCore`), geometry (`CELLS`, `LINES`, `neighbor`, `rotateCell`, `cellCenter`), `slideBoard` and `slideLine`, `swipeDirection` and `directionForKey`,
tier names, `makeState`, a `History` helper for undo, and the save helpers `emptySave`, `validateSave`, `recordFinishedGame` and `mergeSaves`.
`applyMove` returns events for the UI to animate: `move` (from, to, tier), `merge` (the two source cells, target, new tier, gain), `spawn`, `milestone` (new highest tier from 3 up), `win` and `gameOver`.

## Save (version 2)

`{ version: 2, bestScore, bestTier, gamesPlayed, daily: { date, score } | null, streak: { count, lastDate: date | null }, resume: { mode, seed, date, moves } | null }`.
`resume` rebuilds an unfinished game from its seed and encoded moves (never a stored board); `validateSave` replays it and rejects it unless it is a legal game in progress.
Version 1 (`{ version: 1, best }`, the B1 stub) migrates to version 2 with `bestScore = best`. A save from a newer version is rejected. `mergeSaves` merges this device with the cloud copy by keeping every record at its best.

## Modes

Classic hive (endless), Daily Hive (seeded board, leaderboard).

## Controls

Swipe (60-degree sectors), keys Q W E A S D.

## Daily board and leaderboard

One shared board per UTC day; one score per player per day; the server replays the move list. The score is always computed by the server from the replay, never trusted from the client.
A result is accepted for today's UTC date and the day before.

## Look and feel

Palette and theme: Original honeycomb theme: warm amber, wax cream and deep brown; tiers drawn as pollen, wax, honey and royal jelly (no numbers copied from any existing game).

Celebrations (merge pops, milestones, game over) are original effects drawn in code, not copies of any existing game.

## Accounts and data

Optional sign-in (Firebase guest, then Apple or Google). Cloud save sync and the daily leaderboard need it; everything else works
offline without it. Account deletion is available in the app and removes the profile, save and leaderboard rows. No ads, no analytics.

## Screens and flow (G2, offline client)

Boot, onboarding (first launch, three steps, skippable), home (Continue, New game, Daily hive, How to play, Stats, Settings, Credits), game (menu, undo with a count, score, best, moves, top tile, board, optional six direction buttons), result sheet (game over: share, play again, home), win sheet (once, at the Queen), daily (play, continue, today's result, used attempt, streak, countdown to the next UTC board), stats, settings, how to play (directions, merging, spawns, undo, daily, the 14-tier ladder), credits.

Input: swipe (pointer events, six 60-degree sectors from `swipeDirection`, minimum 24px or 6 percent of the board width), keys Q W E A S D, Z or U to undo, the six on-screen buttons (setting). Undo: three per game, one move each.
Daily: one attempt per UTC day (see decision D24). Offline only: no network call is made (tested).

