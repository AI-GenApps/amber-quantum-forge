# Decisions

Owner decisions are final. Later steps add rows for new decisions in the same commit that makes them.

## Owner decisions (from plan.md, 2026-12-14)

| # | Decision |
| --- | --- |
| 1 | Scope: all 103 two-player games of the reference list. The 12 one-player games are out of scope |
| 2 | Modes: same-device split screen plus vs bot with 3 difficulty levels |
| 3 | Offline only: no sign-in, no leaderboard, no cloud save, no migrations, no analytics, no network calls, no Firebase |
| 4 | Online play is deferred to a later epic |
| 5 | Delivery: a base shell PR plus one PR per batch, stacked with `gh stack` (base, then batch 1 to 10) |
| 6 | One app: `apps-games/two-player` (`@web-games/two-player`) with rules and bots in `apps-games/two-player-core` (`@web-games/two-player-core`) |

## Working rules

| # | Rule |
| --- | --- |
| 7 | Working title: "Duo Arcade (working title)", defined once in `apps-games/two-player/src/brand.ts`. The UI keeps it until the owner picks a name from `brand.md` |
| 8 | Art is code: every picture is inline SVG, CSS or Canvas. No image generation, no downloaded or stock images, no raster art files. One original palette and one shape language across all games |
| 9 | Naming: original game names from `plan.md` only. Never a trademarked or existing game name (for example Sorry!, Quoridor, SET, Battleship, Guess Who, Hungry Hippos, Whac-A-Mole, Connect Four, Pop It, 8 Ball Pool) and no meme characters |
| 10 | The reference screenshots and videos under `.agents/references/2-player-games` are study only. Nothing from them (frames, text, assets) is copied into the app or the repo |
| 11 | Portrait only; the lifecycle locks portrait on native and the layout assumes it |
| 12 | Each game is a core (pure logic plus bot, no DOM, tested) and a view (Preact, SVG or Canvas). Bots act through the same actions or inputs as a player and cannot cheat |
| 13 | Shared variants share one core: 10 and 89, 19 and 99, and 8, 75 and 100 (aim and physics kit). Game 74 reuses `@web-games/chess-core` |
| 14 | Chess, chess-core and web-kit are never modified; copy or adapt into the two-player packages instead. Split-screen and multi-touch helpers live in `apps-games/two-player` |
| 15 | Dependencies and `bun.lock` are fixed by the base milestone M1. Later agents never edit `package.json` or `bun.lock`; the core exposes `./kits/*` and `./games/*` as source subpaths for that reason |
| 16 | The catalog starts empty. Each batch appends its entries to `apps-games/two-player/src/catalog/entries.ts` in its register step |
| 17 | Evidence (test output, screenshots) is committed under `.agents/resources/2026-12-14/two-player-pack/<tag>/<milestone>/`, never `/tmp` |
| 18 | Games whose rules are unclear in the plan (21, 41, 49, 51, 69, 77, 78, 85, 89, 93, 107, 113) get a written variant in `rules/<id>.md` before building; simplify rather than guess |

## M1 scaffold decisions

| # | Decision |
| --- | --- |
| 19 | The app has no Firebase, no auth plugin and no `capacitor-assets`: the pack is offline and its art is code. Capacitor plugins kept: android, app, core, haptics, ios, preferences, screen-orientation, share, status-bar, plus the CLI |
| 20 | Dev port 4041, Playwright port 4051. Registry id `two_player`, appId `app.w3dev.twoplayer` |
| 21 | The core imports the kit `Rng` as a type only (a purity test enforces this). Randomness is supplied by the caller, so the core stays pure |
| 22 | No `android/` or `ios/` native projects in the base (out of scope until release work) |
| 23 | The core harness in M1 (`playBotMatch`, `tallyBotMatches`) is a small stand-in over a minimal `MatchRules`; M2 defines the GameCore contract and M3 rebases the harness on it |

## M2 shell decisions

| # | Decision |
| --- | --- |
| 24 | Seats are named Red (seat 1, bottom, coral) and Blue (seat 2, top, blue `#4F9DFF` from `styles/base.css`). The scoreboard and results say Red and Blue between friends and "You" and "Bot" against the bot. The coral and butter of the palette are kept; teal stays for success and highlights |
| 25 | In a bot match the human is seat 1 and the bot is seat 2. The top seat takes no touches in a bot match |
| 26 | GameCore contract: one action type `A` for both models. Turn games change state only in `apply`; real-time games also get `step` once per 1/60 s, and held controls (stick, finger down) are written into the state by `apply`. The bot returns `A \| null`; `null` means "no action this step". Per-seat `view(state, seat)` is the only thing a seat or its bot reads. Documented in `two-player-core/README.md` and typed in `src/match/types.ts` |
| 27 | The core stays free of runtime kit imports. The runner takes a `makeRng(seed)` from the caller (the app passes the kit `createRng`) and derives one seed per round from the match seed, the round and the rematch count; the bot has its own generator so human timing never changes what the game rolls |
| 28 | Match defaults: first to 3 points, at most `2 * pointsToWin - 1` rounds, 3 s countdown, 2 s round result; a game overrides them in `GameCore.match`. After the round cap the leader wins on points, equal points are a draw. The first seat alternates each round and a rematch swaps who starts |
| 29 | Tournament scoreboard: Red and Blue match wins (and draws) of vs Friend matches only, saved in `localStorage` under `duo-arcade.scoreboard`; vs Bot matches are not counted. Settings are saved under `duo-arcade.settings`; both go through the kit save store (versioned, repairing) |
| 30 | Settings are sound, haptics, reduced motion and the frame-rate cap (30 or 60 drawn frames a second; logic always runs at 60 Hz). Reduced motion also follows the system preference. It turns off particles, shake and the countdown animation, not sound or haptics |
| 31 | Leaving a match takes a long press (0.7 s) on the centre-strip exit tab. A short tap and the Android back button only show "Hold to exit". Backgrounding pauses the match and the player resumes from the pause banner |
| 32 | The catalog entry carries everything the shell needs (blurb, rules text, `load`). A batch appends an entry to `src/catalog/entries.ts` and the game view exports `game = defineGame({ core, Seat, Table?, options? })`. The loader checks the module's core id against the entry |
| 33 | Game views draw one seat upright (`Seat`) and the shell renders it twice, turning the top copy 180 degrees by CSS. Touches arrive through `useSeatSink` in the seat's own frame (mirrored for the top seat), at most 2 fingers per seat. Buttons inside a seat keep their own clicks: a touch that starts on a button, link or input is not a seat gesture |
| 34 | The two sandbox games live in `apps-games/two-player/src/shell/sandbox` (ids 9001 and 9002, outside the catalog and outside `src/games`). They are listed on the home screen only when `import.meta.env.DEV` is true, so a production build tree-shakes them out |
| 35 | Sounds are made in code: notes are rendered to PCM, wrapped as WAV in memory, decoded with an offline audio context and handed to the kit audio manager. No audio files ship. Without WebAudio the app stays silent |
| 36 | Unit tests for the core sit next to the code as `src/**/*.test.ts` (the vitest config already includes them). They load the kit rng with a dynamic `import()` because the purity test forbids a static runtime import of the kit in `src/` |

## M3 kit decisions

| # | Decision |
| --- | --- |
| 37 | The bot-vs-bot harness (`harness/bot-vs-bot.ts`) now runs real `GameCore`s through the match runner, replacing the M1 stand-in from decision 23. Seat 2 plays the core's own bot as in a real bot match; seat 1 can take its own bot instance so stateful bots are never shared |
| 38 | The physics world takes its generator from the caller like the rest of the core (decision 27). `cloneWorld` needs `WorldOptions.restoreRng` (the app passes the kit `createRngFromState`) so a copied world continues the same random sequence |
| 39 | CCD covers moving circles only: a circle is swept against circles and segments (`sweep.ts`) so fast balls do not pass through walls. Boxes and slow bodies rely on substeps |
| 40 | Aim angles are radians measured like a protractor: 0 points right, a quarter turn points straight up, counter-clockwise is positive. Screen y grows downwards and every seat aims "up" its own half. Power is a fraction from 0 to 1 |
| 41 | The kit demo games use ids 9101 (`9101-grid-line-three`) and 9102 (`9102-card-dice-dash`). Like the sandbox games (9001, 9002) they sit outside the catalog id range of 1 to 115 |

## B01 register and QA decisions

| # | Decision |
| --- | --- |
| B01-1 | Catalog entries are the single place the home reads; there is no separate core-side catalog. Each core exports its own `meta` (or `metadata`) and a unit test compares it with the entry (slug, name, archetype, touch points, bot), so the two cannot drift |
| B01-2 | The per-game smoke test is one table of games and one driver per game (`e2e/batch-01/drivers.ts`). Drivers act like a player: real touch through CDP for the touch games (Tug of War, Air Hockey, Four in a Row) and a click on the visible controls for button games. Four in a Row uses touch because its invisible column buttons sit under the seat zone and are only the keyboard route |
| B01-3 | A smoke run is "to a result or 60 s". Drivers read only what the page shows (the card, the sum), never the core state, and do not try to win, so slow games (Tic Tac Toe, Snakes & Ladders, Pair Flip, Cannon Duel vs Friend) end on the time limit; the assertions are at least 3 accepted inputs, a known match phase, no console error, no page error and no request to another origin |
| B01-4 | Screenshots per game and mode (`<id>-<slug>-<mode>.png`, plus `-result.png` when the match ended) are written only when `E2E_SHOT_DIR` is set, so ordinary runs write nothing; the committed set lives under `.agents/resources/2026-12-14/two-player-pack/b01/B4/` |


## B02 register and QA decisions

| # | Decision |
| --- | --- |
| B02-1 | Batch 2 appends `BATCH_2` to `src/catalog/entries.ts` (ten grid-turn entries, `batch: 2`, `minTouchPoints: 1`, `hasBot: true`). There is still no core-side catalog (see B01-1); the unit test compares every entry with the `metadata` its core exports. The home sorts by number, so the Grid tab now lists twelve games in id order |
| B02-2 | Batch 2 drivers live in `e2e/batch-02/` (`drivers.ts`, `drivers-more.ts`, `touch.ts`) and reuse `play`, `press` and `enabledIds` from `e2e/batch-01/play.ts`. Every board game is driven by real touch through the seat zone, aimed at the centre of the control the view offers the seat to move (the keyboard route buttons double as position markers). Only Fleet Hunt placement and Fire, the Wall Dash mode switch and the pass-device button are clicked, because those are real buttons |
| B02-3 | Smoke taps are held for 90 ms (about five frames) between finger down and finger up. A zero-length tap hides a whole class of bug: the shell redraws each seat every frame, and a view that rebuilds its gesture sink from the fresh view loses a press that spans a redraw. Batch 1 drivers tap instantly and are left as they were |
| B02-4 | Fix found by the smoke run: Super Tic Tac Toe kept the finger id in a variable inside its `useMemo`, so the per-frame redraw reset it and a real press and lift never placed a mark. The id now lives in a `useRef` (`src/games/9-super-tic-tac-toe/SuperSeat.tsx`) |
| B02-5 | Fleet Hunt is driven through Random placement, then aiming by tap and the Fire button; the device hand-off is the shell's `pass-device-ready` button. Drag placement and rotation stay covered by the view tests |
| B02-6 | Fix round 1, Checkers: the top seat drew the same board as the bottom seat (squares 0 to 11 at the top of its frame), so after the shell turned it half a turn its own pieces sat on the far side. `checkersLayout(size, flip)` now takes a flip for the p2 seat: square n is drawn and read at row 7-r, column 7-c (square 31-n), so each seat's own pieces are in the bottom rows of its upright frame (rules/45.md). Files: `geometry.ts`, `Board.tsx`, `CheckersSeat.tsx`, `view.test.tsx` (new geometry and render tests); screenshots `45-checkers-*` retaken |

## B03 register and QA decisions

| # | Decision |
| --- | --- |
| B03-1 | Batch 3 appends `BATCH_3` to `src/catalog/entries.ts` (ten entries, `batch: 3`, `hasBot: true`). Card Chase, Dice Sheet, Dice Sheet 2, Shut the Box and Backgammon are `CD` with 1 touch point; Mystery Faces and Animal Quiz are `OT` with 1; Topping Memory is `OT` with 2; Tri-Match and Common Symbol are `RT` with 2. There is still no core-side catalog (B01-1); the catalog test compares every entry with the `metadata` or `meta` its core exports. The Other tab is no longer empty, so the home test now lists it |
| B03-2 | Batch 3 drivers live in `e2e/batch-03/` (`dice.ts`, `board.ts`, `deduce.ts`, `fast.ts`) and reuse `play`, `press`, `enabledIds` from batch 1 and `tapId`, `pick` from batch 2 `touch.ts`. `selectThenMove` of batch 2 is now exported for Backgammon. Drivers read only what the page shows: Dice Sheet reads its turn and roll counter, Shut the Box reads the dice and open tiles and solves the subset sum, Tri-Match works out a trio from the card numbers on the table, Common Symbol compares the two public cards, Topping Memory watches the demo on the first pizza then rebuilds it from the tray. Deliberate misses are scripted (every fifth Tri-Match claim, every fifth Common Symbol deal, the second seat's reversed pizza every third round) so the penalty paths run |
| B03-3 | Both deduction games hand the device over in a friend match; the driver presses the shell's `pass-device-ready` button when it shows (B02-5). The two deduction drivers share one table of control names |
| B03-4 | Fix round 1, Animal Quiz: `useCardTaps` kept the finger in a `useMemo` closure keyed on a callback that changed every render, so a re-render between press and lift made a fresh sink that ignored the lift and no card was ever chosen by touch. The layout and callback now live in a ref and the sink is rebuilt only when `enabled` changes (`src/games/97-animal-quiz/useCardTaps.ts`, same family as B02-4). New unit test `useCardTaps.test.tsx` re-renders between press and lift. Screenshots `97-animal-quiz-*` retaken |
| B03-5 | Fix round 1, smoke spec: `inputs` only counted taps sent, so a game that ignored every input still passed. `e2e/batch-03/progress.ts` samples every `data-*` attribute of the match (not the touch counters) before and after each pass; each run must show at least 3 different states, and Mystery Faces and Animal Quiz must also leave the `pick` phase |
| B03-6 | Fix round 2: the batch 1 and batch 2 smoke specs were not changed and do not measure state change (only batch 3 does, B03-5), so status.md describes them as before. Follow-up, not done here: apply the same progress check (`e2e/batch-03/progress.ts`) to `batch-01.spec.ts` and `batch-02.spec.ts`. The Animal Quiz and Super Tic Tac Toe defects (B03-4, B02-4) came from a gesture sink rebuilt on a re-render; other batch 1 and 2 seat views that build their sink in a `useMemo` keyed on a changing callback may drop held taps the same way and would only show in such a check |
| B03-7 | Rules amendments from the batch 3 build, recorded late: #1 Card Chase uses 3 pawns per seat (plan.md says 4) and the castle needs all three; #97 Animal Quiz question 3 is "swims with fins or flippers" (the rules file said "is a fish"); the quiz sheet is 3 by 6 |
| B03-8 | #10 Dice Sheet and #89 Dice Sheet 2 share one engine; the sheet is configuration (rows, turns, scoring), not a second core. #13 Common Symbol keeps its first-to-10 count in game state and reports one match (match 1 of 1) |
| B03-9 | #26 Backgammon is drawn clockwise with each seat's home bottom-right in its own frame. #92 Shut the Box holds a stuck roll (no legal shut) for 1.2 s. #81 Topping Memory also covers the bot's pizza so the player cannot read it. The runner's `InitContext` gained `round`, so a game can vary difficulty by round without keeping the round in its own state |

## B04 register and QA decisions

| # | Decision |
| --- | --- |
| B04-1 | Batch 4 appends `BATCH_4` to `src/catalog/entries.ts`: ten `RT` entries (34 palm-slap, 42 sushi-snatch, 43 mole-pop, 47 gem-snatch, 70 gobble-gators, 72 sumo-tap, 76 splat-race, 83 hot-potato, 105 cash-grab, 110 fruit-slash), `batch: 4`, `hasBot: true`, `minTouchPoints: 2` except #105 which is 4, each loaded with `import("../games/<id>-<slug>")`. There is still no core-side catalog (B01-1); the catalog test compares each entry with the `metadata` its core exports. The Reaction tab now lists 16 games and the catalog 40 |
| B04-2 | #105 Cash Grab needs four touch points (two seats, up to two fingers each) because a banknote needs two fingers at once, and there is no one-finger fallback. The shell's pre-game card already prints "Uses 4 fingers at once" from `minTouchPoints` and warns when the device reports fewer; the entry's rules text also says banknotes need a device with 4 touch points (a catalog test pins both) |
| B04-3 | Batch 4 drivers live in `e2e/batch-04/` (`pads.ts` for the whole-half tap pads: 34, 47, 72, 83, 110; `fields.ts` for target taps: 42, 43, 70; `drags.ts` for drag games: 76, 105; `probes.ts`, `seat.ts`) and reuse `play` from batch 1 and `trackProgress` from batch 3. Every driver is a factory so each run has its own counters, and reads only what the page shows (data attributes, never core state). Real touch through CDP: single taps, a mash at a set rate for Sumo Tap, one floating-stick finger per seat for Splat Race, and one or two fingers dragging a piece to the safe for Cash Grab. Deliberate misses are scripted so the penalty paths run: a dodge with no slap (34), a bluff at a flicker (47), a decoy or empty tap (42, 110), a rival-colour mole or ball (43, 70), a fumbled throw (83) and a carry dropped short of the safe (105) |
| B04-4 | Beyond the B03-5 state-change check, every batch 4 run reads each game's own score from the seat (`e2e/batch-04/probes.ts`: points, grabs, passes, painted cells, banked value) and requires it to rise above zero at some point. A game whose seats ignored the scripted touch would stay at zero even if some other attribute changed |
| B04-5 | Rules amendments from the cores: #72 Sumo Tap works in integer quarter-units with a ring edge of 400 and a 30 s cap per bout; at exactly zero the bout goes to sudden death, and at the cap the leader is the seat that pushed toward the rival's end. #110 Fruit Slash uses its own fruit set (kiwi half, lemon, cherry pair, pear) with its own decoys, and taps are ignored during the sliced beat. #76 Splat Race steers with the joystick gesture (56 pt radius, 12% dead zone); a cell both brushes reach on the same step stays as it was; the board is split in half per seat. Draws in #76 and #105 follow the runner default (a tied round is a draw with no point) |
| B04-6 | #105 Cash Grab keeps its state in seat 1's frame; inputs and views are mirrored for seat 2. A seat presses only in its own half; a held piece cannot be taken by the rival; a banknote needs two fingers on it at once, a coin one |
| B04-7 | #70 Gobble Gators: a tap claims the ball at once and the score applies 8 steps later (when the neck arrives); a finish on the same step goes to seat 1; a tap on empty water does nothing. #83 Hot Potato: the receiving meter starts at a seeded phase. #42 Sushi Snatch: tapping a decoy is a mistake (-1, floor 0) and a tap on a dish in the rival half is not legal. #47 Gem Snatch: an early grab settles on the next step, and the view honours `reducedMotion` (no pulsing glint, no decoy flash). #34 Palm Slap: a dodge still active at the 3 s mark counts as a flinch |
| B04-8 | #34 Palm Slap favours the first attacker: in bot-vs-bot matches seat 1 wins about 74%. Inside one match the roles already swap every exchange, so the edge is one extra opening slap. The match controller swaps the start seat on every rematch (`firstSeat` reaches the core's `init`), so the first attacker alternates between matches; `test/palm-slap-rematch.test.ts` pins that. A deeper change (a random opener, a longer game) would need a new rules decision and is not made here |
| B04-9 | All ten batch 4 views skip the shell's Table layer: each seat has an opaque background and centre strip, and draws its own upright copy of the shared board (so the top player never reads a rotated board). This deviates from the rules files for 47, 110 and 76, which describe one shared drawing in the Table layer |
| B04-10 | Bots keep per-seat state (a reaction timer, a plan), so each seat needs its own bot instance: the cores export bot factories (`createPalmBot()` and the like) and the bot-vs-bot harness takes a separate `seatOneBot` (decision 37), so the simulations never share one |
