# Element Forge — product

## Pitch

A sliding-merge game where tiles are materials, not numbers: pebbles become sand, sand becomes glass, glass becomes lenses and prisms, and a collection book remembers every element you discover.

## Owner decisions (2026-12-13, final)

| # | Decision (owner, final, do not re-ask) |
|---|---|
| O1 | Stack: web, like chess (Vite + Preact 11 + Capacitor 8 on `@web-games/kit`). Delivery: worktrees and a linear gh stack of PRs (base, then one PR per game). Agents merge nothing |
| O2 | v1 scope: full game plus sign-in like chess (Firebase guest, Apple/Google linking), cloud save sync, seeded daily board with a server-validated leaderboard (the server replays the move list with the game core), account deletion, privacy and support pages |
| O3 | No ads, no IAP, no analytics |
| O4 | Offline-first: fully playable with no network; the online UI hides gracefully without env configuration |
| O5 | Originality: do not copy the name, look, art, text or animations of any existing game or brand; never call anything "2048" or "Threes"; original palettes and original celebration effects |
| O6 | Art: Codex image generation first, OpenArt (executor-dezi MCP) as the fallback when Codex output is rejected; commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`; no stock or downloaded images; no text, logos or watermarks in generated art |
| O7 | Brand: three original store names are proposed; the working name lives only in `apps-games/element-forge/src/brand.ts`; the owner confirms the name at the approval gate |
| O8 | TestFlight upload only in mode `testflight` after the owner approves; in build mode nothing is uploaded and no Apple or Firebase resources are created |

## Rules (final, implemented in `apps-games/element-forge-core`, G1)

Every number below is data in `apps-games/element-forge-core/src/elements.ts` and asserted by tests. A change is a new entry in `decisions-log.md`.

1. **Board** 4x4, row-major cells 0..15. Cell value: 0 empty, 1..12 a material (tier + 1), 13 a catalyst.
2. **Moves** four swipes: `0` up, `1` right, `2` down, `3` left (arrow keys or WASD in the app). A swipe that moves or merges nothing is illegal (`IllegalMoveError`). A swipe changes the board if and only if it is legal.
3. **The chain** (tier 0 to 11, names and order are data, no numbers on tiles):

| Tier | Id | Name | Blurb | Points when forged |
|---|---|---|---|---|
| 0 | `pebble` | Pebble | A river-worn stone, the first spark of the forge. | 0 (only spawns) |
| 1 | `sand` | Sand | Two pebbles ground to a warm, fine grain. | 10 |
| 2 | `glass` | Glass | Sand melted clear in the first furnace. | 30 |
| 3 | `lens` | Lens | Glass ground and polished to bend the light. | 60 |
| 4 | `prism` | Prism | A lens cut to split daylight into colour. | 100 |
| 5 | `crystal` | Crystal | A prism grown cold and perfect over a long night. | 150 |
| 6 | `geode` | Geode | A plain stone cracked open on a glittering heart. | 210 |
| 7 | `sapphire` | Sapphire | Deep blue, cut from the heart of a geode. | 280 |
| 8 | `starglass` | Starglass | Glass that remembers every star it has caught. | 360 |
| 9 | `moonstone` | Moonstone | Pale, cool and quietly glowing. | 450 |
| 10 | `sunstone` | Sunstone | A stone that keeps the warmth of a whole summer. | 550 |
| 11 | `forge-heart` | Forge Heart | The ember at the centre of every forge. | 660 |

   Points for tier `t >= 1` are `5 * t * (t + 1)`.
4. **Slide and merge** all tiles slide as far as they can toward the swiped edge. Two neighbouring equal materials (gaps ignored) merge into the next material. Each tile takes part in at most one merge per swipe; pairs form starting at the edge the tiles slide to (`[1,1,1,0]` swiped left gives `[2,1,0,0]`, swiped right `[0,0,1,2]`). Two Forge Hearts do not merge. Score of a swipe is the sum of the points of every forged material.
5. **Spawn** after every legal swipe exactly one tile spawns on a seeded empty cell: a Pebble, or a Sand with probability 1 in 10 (`SAND_ONE_IN`). Draw order from the seeded generator (mulberry32 of `@web-games/arcade-contract`): cell first, then material. A new game starts with two spawns and move number 0.
6. **Catalyst** instead of a material, the spawn after every 25th move (moves 25, 50, 75 ...) is a catalyst tile on a seeded empty cell (one draw, the cell). A catalyst is a movable tile with no tier:
   - Swiping a catalyst against any material (either order, any distance) merges them: the material is upgraded one tier, the catalyst is consumed, the points of the new tier are awarded. It counts as that tile's merge for the swipe (no second merge).
   - A catalyst against a Forge Heart is consumed, the Forge Heart stays, and `CATALYST_CAP_BONUS = 50` points are awarded.
   - Two catalysts never merge; an unused catalyst stays (and blocks like any unequal tile) until a material touches it. Several can be on the board.
   - Full board: a legal swipe always frees at least one cell (a slide keeps the tile count, a merge lowers it), so the spawn, catalyst included, always has a cell. A board that is full but has a merge available is not over.
7. **Collection book** every material forged or spawned for the first time is a discovery. `State.discovered` is a 12-bit mask of the game; the profile `Save.book` is the OR over all games (`recordGame`). Discoveries are announced with a `discover` event the first time a tier appears in a game; the UI compares with `Save.book` (`newDiscoveries`) to celebrate book entries.
8. **Win** forging a Forge Heart (tier 11) wins the run (`win` event once, `hasWon`); play continues.
9. **Game over** no swipe changes the board (`legalMoves` empty, `over` event on the move that causes it). The move list of a finished game is what the daily leaderboard accepts.
10. **Undo** is client side only (`startRun`, `playMove`, `undoMove`): 3 undos per game (`UNDO_LIMIT`), the undone move leaves the move list, so a replay never contains it.

Headline numbers of the contract: `score` is the score above, `best` is the highest tier reached (0..11).

Core contract: every move is `direction 0..3`; `applyMove` is pure and immutable; the game is fully determined by `(seed, moves)`
(`dailyOptions` is `{}`), which is what the server replays. Encoded moves cost one character per swipe (`encodeMoves`).

### Save (version 2)

`{ version: 2, best, bestTier, games, book, catalysts }`: best score, highest tier ever, games played, collection-book mask, catalysts merged.
`validateSave` migrates version 1 (the B1 stub `{ version: 1, best }`), rejects anything malformed and never throws. `mergeSaves(local, cloud)` keeps the maximum of every counter and ORs the books, so cloud sync never loses progress.

## Modes

Classic forge (endless), Daily Forge (seeded board, leaderboard), Collection book.

## Controls

Swipe or arrow keys or WASD. Undo with the button or Z or U (classic only).

## Daily board and leaderboard

One shared board and catalyst schedule per UTC day; one score per player per day; the server replays the move list. The score is always computed by the server from the replay, never trusted from the client.
A result is accepted for today's UTC date and the day before.

## App (G2, offline client)

Screens (kit router, `apps-games/element-forge/src`): home, game (classic and daily), daily, collection book, statistics, settings,
how to play, credits; the first-launch introduction is a three-card sheet over home.

| Screen | What it does |
|---|---|
| Home | Continue game (score and moves of the stored run), New game (asks first when a run exists, the old run counts as played), Daily forge (state: waiting, in progress, done with score), Collection book (found of 12), Statistics, How to play, Settings, Credits |
| Game | Score, best (max of the profile best and the live score), moves, catalyst meter ("Catalyst in N moves", a bar, and a lit state while a catalyst is on the board), the 4x4 board, Undo (3 in classic, none in daily), menu (resume, how to play, settings, end this game, home) |
| Result sheet | Best element reached, score, moves, elements found this game, new best, share, play again (classic) or home |
| Win sheet | Shown once when the Forge Heart is forged; "Keep forging" continues |
| Daily | UTC date, rules, play or resume button, or the result of the day's attempt (with "view the final board", read only), streak, best streak, boards played, best daily score |
| Collection book | 12 materials plus the catalyst; unknown entries are silhouettes with "???" and no blurb |
| Statistics | Best score, highest element, games, total moves, merges, catalysts used, Forge Hearts forged, elements found |
| Settings | Sound effects, vibration, reduce motion, high contrast, colour-blind friendly tiles; Help links; an "Account" card is hidden until `AppEnv.AccountEntry` is provided (the G4 seam) |

Input: swipe on the board (pointer events, a move fires as soon as the drag passes 24 px; the longer axis wins, an exact tie counts as vertical),
arrow keys or W A S D, Z or U to undo. Keys are ignored while a dialog is open or an input has focus. A swipe that moves nothing is not a move.

Daily rules in the app: the board is `core.dailySeed(<UTC date>)`, one attempt per UTC day, no undo, leaving mid-game keeps the attempt (resume),
"End this game" uses the day up. Starting the daily twice returns the stored attempt. The streak counts days with a finished or ended daily;
it lapses after a skipped day. The stored `run.moves` of a finished daily is the `core.encodeMoves` string G4 submits to the leaderboard.

Save: the app save (`element-forge.app` in kit storage, version 1) holds `profile` (the core `Save`, what cloud sync merges), `stats`, the classic run,
today's daily attempt, the streak and the onboarded flag. A run is stored as `{ seed, moves (encodeMoves), undosLeft }` and resumed by replaying the moves
with the core, so a reload restores board, score, moves and the remaining undos (and the last three boards for undo). Damaged parts are dropped, a damaged profile
starts fresh and keeps a `.corrupt` backup. Settings live in `element-forge.settings` (kit) and `element-forge.prefs` (colour-blind switch).

## Look and feel

Palette and theme: Original molten orange, charcoal and glass-blue; materials drawn as small illustrated objects (no numbers copied from any existing game).

Tiles: each material is a code-drawn SVG object on a tinted, glossy tile (pebble, sand dune, glass pane, lens, prism with a spectrum, crystal, geode, sapphire,
starglass star, moonstone, sunstone, Forge Heart); the catalyst is a spark with a dashed blue ring and a pulsing halo. Art slots (`src/art/slots.ts`) take generated
images from G5 and fall back to the drawings when a slot has no file.

Motion (CSS only, off when reduced motion is on, by the in-app switch or the system setting): tiles slide in 120 ms, a merge pops the new tile with a bright flash,
an ember spark burst and a ring (glass-blue sparks when a catalyst caused it), spawns pop in, the result sheet drifts embers upwards.

Accessibility: live region announces each move, merge, spawn, discovery and the end; every tile has a label ("Glass, row 2, column 3"); colour-blind mode swaps the
palette (Okabe-Ito based, no two neighbours alike in lightness) and prints the element name on every tile; high contrast swaps the interface to black, white and yellow;
all text is at least 4.5:1 (asserted by `test/theme.test.ts`, measured in a browser by the G2 evidence script); targets are 48 px or larger.

Layout: mobile-first column (max 560 px), the board is sized to the viewport (`--board-size`), a two-column game screen from 900 px wide and in short landscape,
safe-area insets from the kit screen. The kit portrait lock stays on devices.

Celebrations (merge pops, milestones, game over) are original effects drawn in code, not copies of any existing game.

## Accounts and data

Optional sign-in (Firebase guest, then Apple or Google). Cloud save sync and the daily leaderboard need it; everything else works
offline without it. Account deletion is available in the app and removes the profile, save and leaderboard rows. No ads, no analytics.

## Online (milestone G4)

- Settings has an "Account" card (only when `VITE_*` config is complete): an "Account and cloud save" button opens the shared account sheet (Continue with Apple or Google, sign out, delete account with two confirmations and an optional "erase on this device") and a sync badge shows the state of the cloud save.
- Cloud save: the core profile (best score, best tier, games, collection book, catalysts) merges losslessly between devices (maximum of the counters, union of the book).
- Daily forge: a finished or ended board is submitted as the core move encoding and replayed by the server; the daily screen shows the day's leaderboard. Offline results are queued and retried.
- Without config or network the game is unchanged: no online UI, no requests, no waiting.
- Env: see `apps-games/element-forge/.env.example`.

