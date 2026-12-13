# Drop & Fuse — product

## Pitch

A tap-to-drop merge game: drop tiles into five columns, let equal neighbours fuse, and chase chain reactions with a growing combo multiplier.

## Owner decisions (2026-12-13, final)

| # | Decision (owner, final, do not re-ask) |
|---|---|
| O1 | Stack: web, like chess (Vite + Preact 11 + Capacitor 8 on `@web-games/kit`). Delivery: worktrees and a linear gh stack of PRs (base, then one PR per game). Agents merge nothing |
| O2 | v1 scope: full game plus sign-in like chess (Firebase guest, Apple/Google linking), cloud save sync, seeded daily board with a server-validated leaderboard (the server replays the move list with the game core), account deletion, privacy and support pages |
| O3 | No ads, no IAP, no analytics |
| O4 | Offline-first: fully playable with no network; the online UI hides gracefully without env configuration |
| O5 | Originality: do not copy the name, look, art, text or animations of any existing game or brand; never call anything "2048" or "Threes"; original palettes and original celebration effects |
| O6 | Art: Codex image generation first, OpenArt (executor-dezi MCP) as the fallback when Codex output is rejected; commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`; no stock or downloaded images; no text, logos or watermarks in generated art |
| O7 | Brand: three original store names are proposed; the working name lives only in `apps-games/drop-fuse/src/brand.ts`; the owner confirms the name at the approval gate |
| O8 | TestFlight upload only in mode `testflight` after the owner approves; in build mode nothing is uploaded and no Apple or Firebase resources are created |

## Rules (final, implemented in `apps-games/drop-fuse-core`, milestone G1)

Numbers live in `apps-games/drop-fuse-core/src/constants.ts`; the tests pin every rule below.

1. Board: 5 columns x 7 rows. A column is a stack (gravity is implicit): tiles are listed bottom up and never float.
2. Tiles: tiers 1 to 12 (`MAX_TIER`). The art language names them from sparks to stars (G2/G5). Reaching tier 10 (`WIN_TIER`) sets `won` once; play continues.
3. Queue: the next tile plus a 2-tile preview (3 tiles), drawn from the seeded RNG. Each move drops `queue[0]`, shifts the queue and draws one new tile.
   Spawn weights for tiers 1 to 5 are 34, 28, 20, 12, 6. The cap on spawned tiers grows with the highest tier reached: 3 below tier 6, 4 from tier 6, 5 from tier 9.
4. Move: tap a column (move = column 0 to 4). The tile lands on the lowest free cell of that column. All five columns are always legal while the game runs.
5. Fuse: a group is every set of 2 or more equal tiles touching orthogonally (edge to edge, bent shapes count, diagonals do not). A group fuses into ONE tile of tier
   `min(12, tier + min(size - 1, 3))`: 2 tiles gain 1 tier, 3 tiles gain 2, 4 or more gain 3. A group has at most 4 tiles on the first round (the landing tile plus its
   left, right and lower neighbour); larger groups appear in later rounds.
6. Chain reaction, in rounds (each round is one link):
   1. Find all groups. The first round only has the group of the landing tile, because the board was stable before the drop.
   2. Each group fuses at its anchor: the landing cell in the first round, otherwise the group's first cell in scan order (lowest row first, then leftmost). The other cells are removed. The groups of one round are disjoint and fuse together.
   3. Gravity settles every column (tiles above a removed cell fall).
   4. Repeat until no group is left. Every round removes at least one tile, so a chain always ends (at most 40 links on a 5 x 8 working board).
7. Score: placing a tile gives 1 point (`DROP_POINTS`; the fatal drop gives none). A fuse gives `2^newTier x link`, where `link` is the number of the round (1, 2, 3, ...), so the combo multiplier is 1 for the first fuse and grows by 1 per link. It resets with the next move. Groups of the same round share that round's multiplier.
8. Game over: a drop that would overflow a column ends the game. The tile lands on virtual row 8 of its column and the chain resolves first: if it fuses (with the tile below it, which frees a cell) the game goes on, otherwise that tile is discarded and the game is over. A full column is therefore a danger, not an illegal move: dropping an equal tile on it is how you survive.
9. Best: the game's second headline number is the highest tier reached (`bestOf`). The state also tracks the longest chain.

State is plain JSON (`rng`, `cols`, `queue`, `score`, `moves`, `highest`, `bestChain`, `lastChain`, `won`, `over`). The move list is one character per drop (`encodeMoves`); undo is a client concern (keep older states), not part of the replay.

Events of a move (for animation and sound): `drop`, per link `fuse` (cells, size, tier to tier, anchor, points) and `settle` (falls), then `chain` (2 or more links), `milestone` (a fuse raised the highest tier), `overflow`, `win`, `gameOver`.

Core contract: every move is serialisable (`column 0..4`); `applyMove` is pure; the game is fully
determined by `(seed, options, moves)`, which is what the server replays. `dailyOptions` is `{}`.

## Save (version 2)

`bestScore`, `highestTier`, `longestChain`, `gamesPlayed`, `daily` (last daily result: UTC date, score, best tier or null) and `current` (the classic game in progress as `{ seed, moves }`, resumed by replay, or null). `validateSave` migrates version 1 (the B1 scaffold `{ version, best }`) through `SAVE_MIGRATIONS`, drops unknown fields, rejects bad data without throwing, and forgets a `current` game that is over or does not replay. Settings and onboarding flags are added by G3 with a version bump and a migration step.

## Modes

Classic (endless), Daily Drop (seeded queue, leaderboard).

## Controls

Tap a column or number keys 1 to 5; hold (or hover, or focus) a column to preview where the tile lands and whether it fuses. Left and right arrows move between columns, U or Z undo, Esc or P open the menu.

## Daily board and leaderboard

One shared queue per UTC day; one score per player per day; the server replays the column list. The score is always computed by the server from the replay, never trusted from the client.
A result is accepted for today's UTC date and the day before.

## Look and feel

Palette and theme: Original deep violet and electric lilac with neon-ember accents; tiers drawn as sparks to stars (no numbers copied from any existing game).

Celebrations (merge pops, milestones, game over) are original effects drawn in code, not copies of any existing game.

## Accounts and data

Optional sign-in (Firebase guest, then Apple or Google). Cloud save sync and the daily leaderboard need it; everything else works
offline without it. Account deletion is available in the app and removes the profile, save and leaderboard rows. No ads, no analytics.

## Client (G2, offline)

Implemented in `apps-games/drop-fuse/src` on `@web-games/kit` and `@web-games/drop-fuse-core`.

### Tiers

12 tiers, named from sparks to stars: 1 Spark, 2 Ember, 3 Flicker, 4 Flame, 5 Blaze, 6 Flare, 7 Comet, 8 Meteor, 9 Nova, 10 Star (the win tier), 11 Pulsar, 12 Supernova.
Every tile shows its tier number plus a starburst glyph whose spike count grows with the tier (3 spikes at tier 1, 12 from tier 10; tiers 11 and 12 add an inner ring), so a tier never depends on colour alone.
Names live in `src/board/tiers.ts`; colours in `src/theme/palettes.ts` (default, high contrast, colour-blind palettes; the label colour is picked per tile for 4.5:1).

### Screens

Onboarding (first launch, four rule steps, skippable), Home (continue, new game, daily, statistics, how to play, settings, credits), Game (score, best tier, moves, next tile plus the 2-tile preview,
undo, menu), Menu sheet (resume, how to play, settings, new game or end run, home), Win sheet (tier 10: keep playing or finish), Result sheet (stats, share, play again), Daily Drop (today's board, streak,
one attempt), Statistics (totals, streaks, tier ladder), Settings (sound, vibration, reduce motion, high contrast, colour-blind tiles, reset progress), How to play, Credits.
Settings has an Account card (account and cloud save sheet, sync badge) and Daily Drop shows the leaderboard, both only when online play is configured (`VITE_*`, see `.env.example`); otherwise neither exists.

### Rules of the client

- Undo: 3 per game, one step at a time (a second undo needs a new drop in between); stored with the game so a reload cannot refill it. Undo is a client concern: the move list simply loses its last drop.
- Daily Drop: the board of the UTC date (`dailySeed(date)`); one attempt per UTC day. Opening it starts the attempt (persisted); leaving and returning resumes the same board; the attempt ends at game over or via Menu, End this run. After that the board is closed until the next UTC day. A run left from an earlier day is settled (finished with its current score) when the app opens.
- Streak: finishing a daily on consecutive UTC days raises the streak; a gap resets it to 1 on the next finished daily (the displayed streak drops to 0 as soon as a whole day was missed). Best streak is kept.
- A game with no drop played does not count as played. New game, End this run and Finish game count the game in the statistics.
- Save: classic game in progress = core `Save.current` (`{ seed, moves }`, replayed on load); daily in progress, streak, onboarding and undo counts = `drop-fuse.app`; settings = `drop-fuse.settings` (the kit's switches plus `colorBlind`). A corrupt value falls back to defaults and is backed up by the kit save store.
- Animation: the core resolves a move at once; `src/board/timeline.ts` turns its events into frames (drop, slide together, pop, gravity) and `src/board/player.ts` plays them on CSS transforms. Tapping during an animation finishes it first, so input never waits. Reduced motion (the setting or the system preference) shows the end state at once with the effects as plain text.
- Feedback: sounds are synthesised in code (`src/audio`), haptics are a light tap per drop, a medium impact per fuse, a heavy one for chains; everything goes through the feedback bus.
- Layout: board sized by container query units from the free space (5:7), single column on phones, two columns (info left, board right) from 900 px wide or in landscape from 700 px; safe areas are handled by the kit screen; 44 px minimum targets.
