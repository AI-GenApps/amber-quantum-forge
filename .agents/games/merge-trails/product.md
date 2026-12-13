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

## Rules (final, implemented in `apps-games/merge-trails-core`, milestone G1)

Source of truth for every number is the core; this section is what the tests assert.

### Board and tiles

- Boards are 4x4 or 5x5. A cell is empty, a **tier tile** (tier 1 to 12), a **key tile**, a **stone**, **ice** or a **lock**.
- A swipe (up, right, down, left) slides every tile as far as it can. Two equal tier tiles that meet merge into one tile of the next tier, placed at the cell nearest the swipe edge. Each tile merges at most once per swipe (`2 1 1` swiped left is `2 2`, never a chain). Tier 12 is the top and does not merge.
- A swipe that changes nothing is illegal and does not count as a move. Moves are the integers 0 up, 1 right, 2 down, 3 left, one character each in the encoded list.
- Points: a merge into tier t pays `3 * 2^(t-1)` (tier 2 pays 6, tier 5 pays 48). Each ice cell that melts pays 10, each lock that opens pays 30.

### Obstacles

| Obstacle | Rule |
|---|---|
| Stone `#` | Never moves, never goes away. Tiles stop in front of it and never merge across it; it cuts a line into independent segments. |
| Ice `*` | Blocks exactly like a stone while it is there. At the **end** of a swipe, every ice cell that is orthogonally next to a cell where a merge happened in that swipe melts to empty (so ice stays solid for the whole swipe; a diagonal or two-cell-away merge does nothing; one merge melts every ice cell around it). |
| Lock `L` | Blocks like a stone. Opens when a **key tile** is pushed into it: a key that ends the swipe at the front of its segment with the lock directly ahead is used up, and the lock (both vanish) turns into an empty cell at the end of the swipe. Tiles behind the key stay where they are that swipe. |
| Key tile `K` | Slides like a tile, never merges with a tile and separates equal tiles on either side of it. It is the only way to open a lock; it is not worth points by itself. |

### Spawns

A tile appears on a seeded random empty cell after every `spawnEvery`-th move (levels: 1 or 2 per the level; endless and daily: after every move). Tier is drawn from the level's `spawnTiers` (endless and daily: 1, 1, 1 or 2). Nothing spawns on the winning move or when no cell is free. The generator is the arcade contract's mulberry32, so the whole game is a function of `(seed, options, moves)`.

### Modes

| Mode | Board | Ends when |
|---|---|---|
| Campaign level (options `{mode:"level", level:1..40}`) | The level's map; spawns follow the level's fixed seed `levelSeed(id)`, so every attempt of a level is the same puzzle | The goal is met (win), the move limit is reached without the goal, or no swipe changes the board |
| Endless (`{mode:"endless", size:4 or 5}`, default 4) | Empty board, two starting tiles, no obstacles | No swipe changes the board, or 5000 moves (the cap that keeps an encoded game under 20 000 characters) |
| Daily Trail (`{mode:"daily"}`) | 5x5 from the UTC date seed: 2 or 3 stones, 2 ice, 1 lock, 1 key tile, 2 starting tiles, redrawn until a first move exists | Same as endless |

### Goals, limits and stars (campaign)

- Goals: **reach tier X** (a tile of tier X or more is on the board), **clear all ice** (no ice cell left) or **reach score S**. Every level also has a move limit; a win on the very last allowed move still counts.
- The goal is checked right after the slide (before the spawn); a level is won the moment it is met.
- Stars depend only on the number of moves used: `<= stars[0]` is 3 stars, `<= stars[1]` is 2 stars, otherwise 1. Every level stores a reference solution that earns 3 stars.
- Lost: move limit reached without the goal ("outOfMoves"), or no legal swipe ("stuck").
- The 40 levels: chapters of 8 on the same ladder. Trailhead 1-8 (stones, tier and score goals), Frostline 9-16 (ice), Keyhole Pass 17-24 (keys and locks, some ice only reachable through a lock), all 4x4; Stone Meadows 25-32 and Summit Ridge 33-40, all 5x5. Limits and stars come from the solver (`scripts/solve-levels.ts`): with `d` the shortest solution its beam search found, 3 stars at `d + ceil(0.15d)`, 2 stars at `d + ceil(0.45d) + 1`, limit `d + ceil(0.9d) + 2`. Level data: `src/levels/data-a.ts`, `data-b.ts`, `tuning.ts`.

### Undo

Client side only (`History` in the core): campaign and endless allow it (30 steps), the daily board does not. The server never sees undone moves; only the moves still on the stack are submitted.

### Save (version 2)

`{version, levels[40] {stars 0-3, bestMoves, bestScore}, endless {bestScore, bestTier, games}, daily {lastDate, lastScore, bestScore, played, streak}}`. Version 1 (the B1 stub `{best}`) migrates into `endless.bestScore`. Level n opens when level n-1 has at least one star. Two saves merge field by field to the best of each, so cloud sync never loses progress.

Core contract: every move is serialisable (`direction 0..3 (up, right, down, left)`); `applyMove` is pure; the game is fully
determined by `(seed, options, moves)`, which is what the server replays.

## Modes

Campaign (40 levels), Endless, Daily Trail (seeded board, leaderboard).

## Controls

Swipe or arrow keys or WASD; undo and restart on levels (not in daily).

## Daily board and leaderboard

One shared obstacle board per UTC day (`dailySeed(date) = fnv1a("merge-trails:daily:<date>")`); one score per player per day; the server replays the move list with `dailyOptions = {mode:"daily"}` and requires the replayed game to be finished. The score is always computed by the server from the replay, never trusted from the client.
A result is accepted for today's UTC date and the day before.

## Look and feel

Palette and theme: Original forest green, frost blue and slate; a trail-map look with moss, ice and stone motifs (no numbers copied from any existing game).

Celebrations (merge pops, milestones, game over) are original effects drawn in code, not copies of any existing game.

## Accounts and data

Optional sign-in (Firebase guest, then Apple or Google). Cloud save sync and the daily leaderboard need it; everything else works
offline without it. Account deletion is available in the app and removes the profile, save and leaderboard rows. No ads, no analytics.
