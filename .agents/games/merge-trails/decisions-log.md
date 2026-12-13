# Merge Trails — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Merge Trails", slug `merge-trails`, registry id `merge_trails`, appId `app.w3dev.mergetrails`, dev port 4034 | Fixed by the epic brief; the name is read only from `apps-games/merge-trails/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `merge-trails` (also the API path segment and the daily seed namespace) | One id everywhere |

## 2026-12-13 — milestone G1 (headless rules)

| # | Decision | Rationale |
|---|---|---|
| D4 | Moves are the integers 0 up, 1 right, 2 down, 3 left, one encoded character each. The state holds `mode`, `level`, `size`, flat `cells`, `rng`, `moves`, `score`, `best`, `status`, `stars` | Plain JSON, tiny encoded games (the move cap of 5000 stays far below the 20 000 character limit) |
| D5 | Cells are integers: 1..12 tier tiles, 13 key tile, 20 stone, 21 ice, 22 lock, 0 empty. Tiers 1 to 12, tier 12 does not merge | One flat array, cheap equality and hashing for the solver |
| D6 | Ice is a frozen empty cell, not a frozen tile. It blocks like a stone and melts at the END of a swipe when a merge cell of that swipe is orthogonally next to it | "Breaks when a merge happens next to it", deterministic and independent of line order; solid for the whole swipe so ice behaves exactly like a wall while tiles move |
| D7 | A lock is opened by a key tile pushed into it: the key must end a swipe at the front of its segment with the lock directly ahead; both vanish at the end of the swipe, tiles behind the key stay put that swipe. Key tiles never merge with tiles | Keeps "key merges into the lock" a puzzle of steering one tile rather than another tier ladder; locks need a key in every level that has one (tested) |
| D8 | Points: a merge into tier t pays `3 * 2^(t-1)`, melted ice 10, opened lock 30 | Original scale (not the usual doubling numbers), makes score goals reachable |
| D9 | Goal is checked right after the slide, before the spawn; no spawn on the winning move; a win on the last allowed move counts; the move limit is `outOfMoves`, no legal swipe is `stuck`. `legalMoves` is empty exactly when the game is over | Contract rule, and a puzzle ends at the moment it is solved |
| D10 | Levels spawn from a fixed per-level seed (`levelSeed(id) = fnv1a("merge-trails:level:<id>")`) after every `spawnEvery`-th move (1 or 2), so a level is the same puzzle on every attempt and a solver can prove it | A seeded spawn is still a handcrafted puzzle; a solver replays it exactly |
| D11 | Stars depend only on moves used: 3 stars within `stars[0]`, 2 within `stars[1]`, else 1. Every level stores a reference solution (3 stars) found by `scripts/solve-levels.ts` (beam 6000, depth 90); thresholds are `d+ceil(.15d)`, `d+ceil(.45d)+1`, limit `d+ceil(.9d)+2` where d is the shortest solution found | Solvability and attainable 3 stars are proven by data replayed in tests, and tuning is regenerated with one command |
| D12 | Level maps are written as rows of characters (`.`, `#`, `*`, `L`, `K`, `1`..`9`, `a`..`c`) in `src/levels/data-a.ts` and `data-b.ts`; goals (tier, ice or score) and spawn rules are data. Level ids 1-24 are 4x4 (chapters Trailhead, Frostline, Keyhole Pass), 25-40 are 5x5 (Stone Meadows, Summit Ridge). Levels 20 and 22 cannot be solved when their lock is replaced by a stone (tested) | Readable, reviewable and testable level content |
| D13 | Endless: 4x4 (or 5x5 by option), empty board, two starting tiles, spawn after every move (tier 1, 1, 1 or 2), capped at 5000 moves. Daily: 5x5, 2 or 3 stones, 2 ice, 1 lock, 1 key tile on seeded cells plus 2 starting tiles, redrawn until a first move exists; the server replays with `dailyOptions = {mode:"daily"}` only | Always playable (tested for 800 dates); the cap bounds replay cost and encoded size |
| D14 | `newGame` throws `RangeError` for options it does not know; `core.replay` turns that into `{valid:false, reason:"bad_seed"}` and never throws | Contract: replay never throws; `bad_seed` is the nearest failure code in the contract |
| D15 | Undo is client-side (`History`: 30 steps; allowed in levels and endless, never on the daily board) and is not part of the move list | Task brief; the leaderboard stays honest |
| D16 | Save version 2 (`levels[40]`, `endless`, `daily`); version 1 (B1 stub `{best}`) migrates into `endless.bestScore`; `mergeSaves` takes the best of every field; `progressOf` lets sync prefer the save with more stars | `validateSave` never throws and drops unknown fields |
| D17 | Original names and wording only: chapters "Trailhead", "Frostline", "Keyhole Pass", "Stone Meadows", "Summit Ridge"; tiers are plain integers 1 to 12 that the UI may skin (the numbers shown are G2's choice, not 2, 4, 8) | Owner decision O5 (originality) |

## 2026-12-13 — milestone G2 (offline client)

| # | Decision | Rationale |
|---|---|---|
| D18 | Board is DOM: absolutely positioned tiles moved with CSS `transform` (130 ms), one stable id per tile so the browser animates the slide. A merge leaves two ghost tiles that slide into the merge cell and vanish while the new tier pops; spawns scale in after the slide. Tile identity is rebuilt from the core's `TrailEvent`s (`src/board/tiles.ts`) and checked against the real cells after every move (fallback: rebuild without animation). A property test replays random games on all 40 levels, endless and daily and asserts no fallback | 60 fps on a mid-range phone without canvas; no state besides the core's |
| D19 | Original celebration effects: a ring plus six sparks at every merge (bigger at tier 6 and above), frost shards when ice melts, a double ring when a lock opens. CSS only, removed after 760 ms, hidden when motion is reduced | Owner decision O5 |
| D20 | Tiles show the plain tier number 1 to 12 (never 2, 4, 8). Normal palette runs moss, teal, frost blue, lantern gold, ember. The colour-blind and high-contrast palette is a single light-to-dark ramp (every tier darker than the last) plus a dash, dot or double outline per tier, so tiers read without telling hues apart. Tile text is picked per tile (near-black or white) and a test proves 4.5:1 for all 12 tiers and the key in both palettes | Accessibility without a second layout |
| D21 | Input: pointer-event swipe that fires the moment the drag passes max(24 px, 8% of the board), arrows and WASD, Z undo, R opens the menu (restart is never one key press away). Four off-screen "Move up/right/down/left" buttons appear on keyboard focus for screen reader and switch users. A polite live region announces every move, merge, ice melt and lock opening | Phones, desktop and assistive tech |
| D22 | Undo: 5 per attempt in campaign and endless (core `History`, 30 deep), none on the daily board; a lost level can still undo its last move, a won level or a finished endless run cannot | Brief: limited undo count |
| D23 | One save slot `merge-trails.profile` (kit save store, version 1): the core `Save` (`progress`), the level or endless run as `{options, seed, moves, undosUsed, date, ended}`, today's daily attempt, `onboarded`, `colourBlind`. A run is restored by replaying its moves with the core, so a reload resumes the exact board and the undo stack. Sound, haptics, reduced motion and high contrast stay in the kit settings store | Resume after reload with no extra state format; the same move list is what G4 submits |
| D24 | Daily rule: the date is the UTC date (`utcDateOf(clock.now())`), the seed is the core's `dailySeed(date)`. First open creates the attempt and stores it at once, so leaving and coming back resumes the same board. The attempt ends when the board is stuck or when the player chooses "End run" (their score so far counts, stored as a finished attempt; the core record uses the state with status "stuck"). A day already in the save (also from a synced save) is "done" and cannot be replayed until the next UTC day | One attempt per day; streak uses core `recordDaily` |
| D25 | Home shows Continue (restored run, only if still playing), Campaign with star total, Daily Trail with its state, Endless 4x4 and 5x5. Level map lists five chapters of eight with stars and lock state; a locked level is `aria-disabled` with a "locked, clear level N first" label | Unlock order of the core (`isLevelUnlocked`) |
| D26 | Sound is synthesised in code (`src/audio/synth.ts`: sine bells, filtered noise; WAV built in memory and handed to the kit audio manager through its `fetchBuffer` option with `synth:` urls). No sound files, no licences, no network. There is no music, so no music switch. Haptics: light or medium impact on merge by tier, heavy on a lock, success on a win, warning on a loss | Original audio, offline |
| D27 | System fonts (`ui-rounded`, `system-ui`) until G5 bundles a face; art slots (`src/art/slots.ts`) look for `src/art/files/<slot>.webp` (`key-art`, `tile-1` to `tile-12`, `tile-key`, `cell-stone`, `cell-ice`, `cell-lock`) and fall back to the code-drawn tile, cell or home board | G3/G5 art drops in with no code change |
| D28 | Settings: sound, haptics, reduce motion (also follows the system), high contrast, colour-blind tiles, how to play, credits, reset (confirmed). The "Account" card is behind `ACCOUNT_ENTRY_ENABLED` in `src/online/seam.ts` (false); the daily leaderboard goes in the same place in G4 | Seam for G4 |
| D29 | Layout: the game screen is a grid that fills the viewport with no page scroll (board sized with container query units); landscape at 560 px and wider puts the board left and score, goal and controls right; the screens cap at 720 px and the game at 1040 px on desktop. Audited in Chromium at 360x740, 430x932, 740x360, 820x1180 and 1280x800: no horizontal overflow, every button at least 44 px | Brief |
