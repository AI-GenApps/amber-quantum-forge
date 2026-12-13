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

## Rules (final, implemented in `apps-games/tide-tiles-core`, G1)

Constants live in `src/types.ts`: `SIZE 4`, `TIDE_PERIOD 8`, `MAX_TIDE 2`, `RECEDE_TIER 6`, `MAX_TIER 15`, `WIN_TIER 10`.

1. **Board and tiles.** 4x4, cells are row-major 0..15 with row 0 at the top. A tile is a tier (1..15); its value is `2 ** tier`, shown only as an accessibility label (the art shows sea objects, see Look and feel). Tiles of the top tier (15) never merge.
2. **Swipe.** Four moves: 0 up, 1 right, 2 down, 3 left. A swipe slides every tile above the water as far as it goes. Two equal tiles that collide merge into one tile of the next tier. A tile merges at most once per swipe, and pairs form from the edge the tiles move towards (left of `3 3 3 _` gives `4 3 _ _`). A swipe that changes nothing is illegal: it throws, it spawns nothing and it does not count.
3. **Score.** Every merge that creates a tile of tier `t` scores `2 ** t`. Nothing else scores. The second headline number (`best`) is the highest tier ever on the board.
4. **Spawn.** After every legal swipe one tile appears on a random open cell above the water: tier 1 nine times in ten, tier 2 one time in ten (two draws from the seeded RNG: the cell, then the tier). The game starts with two such tiles. If rising water leaves no open cell above it, no tile spawns that swipe.
5. **Tide.** `swipes` counts legal swipes. On every 8th swipe the tide rises one row from the bottom, to at most 2 rows. Rows under water are frozen as a whole: their tiles neither move nor merge, nothing slides into or through them (a tile sliding down stops at the water line even over an empty submerged cell), and they take no spawns. The dry area is therefore 4 rows, then 3, then 2.
6. **Recede.** If a swipe creates a tile of tier >= 6 by merging, the tide recedes one row (one row per swipe at most, however many big merges happen). The highest submerged row thaws first, so with two rows under water the row above the bottom thaws and the bottom row is the last to go. Thawed tiles take part from the next swipe; the freed empty cells may take the spawn of the same swipe.
7. **Order inside one swipe.** Slide and merge, score, recede, rise, spawn. A swipe that is both the 8th and a big merge therefore recedes first and then rises, so the tide ends where it started. The rise cadence is absolute (swipe 8, 16, 24...), it is not reset by a recede.
8. **Game over.** No legal swipe: every direction leaves the dry rows unchanged. Frozen tiles never help (equal frozen tiles do not count as moves, empty frozen cells are not space). The game also ends at 20 000 swipes (`MAX_MOVES_PER_GAME`), which is unreachable in practice.
9. **Win.** `isWon` is true once a tier-10 tile exists (value 1024). It is a milestone for the interface; the run continues until game over.

Core contract: a move is the direction number 0..3, one character in the encoded move string; `applyMove` is pure and returns `{ state, events }`
(`slide`, `merge`, `spawn`, `tide-rise`, `tide-recede`, `game-over`, in the order they happen, for animation); the game is fully determined by
`(seed, moves)`, which is what the server replays (the daily options are empty). Undo is a client feature: the app keeps earlier states and never
puts undone swipes in the move list.

### Save schema (version 2)

`{ version, bestScore, bestTier, gamesPlayed, totalSwipes, daily: { "YYYY-MM-DD": score }, run: { seed, moves } | null }`.
`run` is an unfinished game as its seed and encoded swipes, resumed by replaying (`resumeRun`); a run that no longer replays or is already over is
dropped by `validateSave`, not an error. `daily` keeps the 60 most recent days. Version 1 (`{ version: 1, best }`, the first scaffold) migrates to
version 2 through `MIGRATIONS[1]`; a save from a newer version is rejected.

### Balance note (G1 measurement)

A one-swipe-lookahead bot that values open dry cells survives a median of about 70 swipes (25 to 150 over 100 seeds), builds a tier-6 tile in about
two games out of three and triggers recedes regularly. Always swiping left, down, right, up ends in 25 to 35 swipes. The constants above are the
knobs if playtests in G2 and G3 find it too harsh (a higher `TIDE_PERIOD`, a lower `RECEDE_TIER`).

## Modes

Classic run (endless), Daily Tide (seeded board, leaderboard).

## Controls

Swipe (pointer drag, 28 px or 10% of the board, whichever is smaller, at least 16 px), arrow keys or W A S D. Four move buttons exist for keyboard and screen-reader users (hidden until focused). Undo (button, Ctrl or Cmd Z, or U) takes back one swipe and is limited to 3 per classic run; the daily board has no undo. Escape or P opens the menu.

## Daily board and leaderboard

One shared board per UTC day (seeded from `dailySeed(date)`); one score per player per day; the server replays the move list. The score is always computed by the server from the replay, never trusted from the client.
A result is accepted for today's UTC date and the day before.

## Look and feel

Palette and theme: Deep sea teal and coral; foam-white highlights; original tile tiers drawn as pebbles-to-shells of the sea (no numbers copied from any existing game; numerals only as accessibility labels).

Celebrations (merge pops, milestones, game over) are original effects drawn in code, not copies of any existing game.

## Accounts and data

Optional sign-in (Firebase guest, then Apple or Google). Cloud save sync and the daily leaderboard need it; everything else works
offline without it. Account deletion is available in the app and removes the profile, save and leaderboard rows. No ads, no analytics.

### Cloud save merge (G4)

When this device and the cloud copy differ, the game merges them and never asks: best score and best tier keep the higher value, games played and total swipes keep the higher count, banked daily days are united (a shared day keeps the higher score), and the saved run is the later one (more games played wins, then more swipes). Device-only settings (palette, numbers on tiles, intro seen, undos left) are not synced. Where it lives in the app: Settings > Account (sheet with Apple and Google sign-in, sign out, delete account) and the cloud-save chip; the Daily screen shows the leaderboard of the day. None of this appears without the `VITE_*` environment (see `apps-games/tide-tiles/.env.example`).
