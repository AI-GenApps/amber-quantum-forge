# Two-player pack: game status

All 103 games, one row each. Status values: `todo`, `rules written`, `core`, `view`, `registered`, `smoke passed`. Batch steps B1 to B4 update the rows of their batch; the base ships no games. The detail table per batch follows the main table. Source of the data: `.claude/workflows/two-player-pack-batches.json` on the workflow branch.

Archetypes: GT grid-turn, CD card/dice, RP real-time physics, RT reaction/tap, AS aim-and-shoot, OT other.

| id | slug | name | batch | archetype | status |
| --- | --- | --- | --- | --- | --- |
| 1 | card-chase | Card Chase | 3 | CD | smoke passed |
| 2 | mystery-faces | Mystery Faces | 3 | OT | smoke passed |
| 3 | snow-fight | Snow Fight | 6 | AS | smoke passed |
| 4 | shape-snap | Shape Snap | 1 | RT | smoke passed |
| 6 | wall-dash | Wall Dash | 2 | GT | smoke passed |
| 7 | tri-match | Tri-Match | 3 | RT | smoke passed |
| 8 | putt-shot | Putt Shot | 7 | AS | smoke passed |
| 9 | super-tic-tac-toe | Super Tic Tac Toe | 2 | GT | smoke passed |
| 10 | dice-sheet | Dice Sheet | 3 | CD | smoke passed |
| 11 | cup-toss | Cup Toss | 7 | AS | smoke passed |
| 13 | common-symbol | Common Symbol | 3 | RT | smoke passed |
| 17 | track-racers | Track Racers | 6 | RT | smoke passed |
| 18 | bullseye-bow | Bullseye Bow | 6 | AS | smoke passed |
| 19 | critter-stack | Critter Stack | 9 | RP | smoke passed |
| 20 | quick-shot | Quick Shot | 6 | AS | smoke passed |
| 21 | flip-runner | Flip Runner | 6 | RP | smoke passed |
| 23 | dart-board | Dart Board | 7 | AS | smoke passed |
| 24 | court-hop | Court Hop | 8 | RP | smoke passed |
| 25 | cannon-duel | Cliff Cannons | 1 | AS | smoke passed |
| 26 | backgammon | Backgammon | 3 | CD | smoke passed |
| 27 | flick-soccer | Flick Soccer | 10 | AS | smoke passed |
| 29 | spinner-bowl | Spinner Bowl | 8 | RP | smoke passed |
| 30 | knife-toss | Knife Toss | 6 | RT | smoke passed |
| 31 | tug-of-war | Tug of War | 1 | RT | smoke passed |
| 33 | tic-tac-toe | Tic Tac Toe | 1 | GT | smoke passed |
| 34 | palm-slap | Palm Slap | 4 | RT | smoke passed |
| 35 | pair-flip | Pair Flip | 1 | CD | smoke passed |
| 36 | pool-8 | Pool 8 | 10 | AS | smoke passed |
| 37 | rock-paper-scissors | Rock Paper Scissors | 1 | RT | smoke passed |
| 38 | spot-kicks | Spot Kicks | 6 | AS | smoke passed |
| 39 | circuit-cars | Circuit Cars | 10 | RP | smoke passed |
| 40 | tank-duel | Tank Duel | 9 | RP | smoke passed |
| 41 | shield-fleet | Shield Fleet | 8 | RP | smoke passed |
| 42 | sushi-snatch | Sushi Snatch | 4 | RT | smoke passed |
| 43 | mole-pop | Mole Pop | 4 | RT | smoke passed |
| 44 | bamboo-slice | Bamboo Slice | 7 | AS | smoke passed |
| 45 | checkers | Checkers | 2 | GT | smoke passed |
| 46 | crab-volley | Crab Volley | 8 | RP | smoke passed |
| 47 | gem-snatch | Gem Snatch | 4 | RT | smoke passed |
| 48 | cop-and-robber | Cop and Robber | 9 | RP | smoke passed |
| 49 | rocket-barrage | Rocket Barrage | 7 | AS | smoke passed |
| 50 | bow-rush | Bow Rush | 6 | RT | smoke passed |
| 51 | frog-flies | Frog Flies | 9 | RP | smoke passed |
| 52 | beetle-ball | Beetle Ball | 9 | RP | smoke passed |
| 53 | crown-chase | Crown Chase | 8 | RP | smoke passed |
| 54 | fish-dash | Fish Dash | 8 | RP | smoke passed |
| 55 | bubble-nim | Bubble Nim | 2 | GT | smoke passed |
| 56 | quick-math | Quick Math | 1 | RT | smoke passed |
| 57 | timber-tap | Timber Tap | 5 | RT | smoke passed |
| 58 | mancala | Mancala | 2 | GT | smoke passed |
| 59 | hammer-strike | Hammer Strike | 5 | RT | smoke passed |
| 60 | bag-toss | Bag Toss | 7 | AS | smoke passed |
| 61 | block-hop | Block Hop | 5 | RT | smoke passed |
| 62 | rag-kick | Rag Kick | 10 | RP | smoke passed |
| 63 | cracking-ice | Cracking Ice | 8 | RP | smoke passed |
| 64 | dot-bloom | Dot Bloom | 2 | GT | smoke passed |
| 65 | cab-dash | Cab Dash | 8 | RP | smoke passed |
| 66 | flip-wrestle | Flip Wrestle | 10 | RP | smoke passed |
| 67 | snakes-ladders | Snakes & Ladders | 1 | CD | smoke passed |
| 68 | sling-puck | Glacier Flick | 7 | AS | smoke passed |
| 69 | wheelie | One-Wheel Wonder | 5 | RT | smoke passed |
| 70 | gobble-gators | Gobble Gators | 4 | RT | smoke passed |
| 72 | sumo-tap | Sumo Tap | 4 | RT | smoke passed |
| 73 | air-hockey | Air Hockey | 1 | RP | smoke passed |
| 74 | chess | Chess | 2 | GT | smoke passed |
| 75 | mini-golf | Mini Golf | 7 | AS | smoke passed |
| 76 | splat-race | Splat Race | 4 | RT | smoke passed |
| 77 | reel-race | Reel Race | 5 | RT | smoke passed |
| 78 | castle-smash | Castle Smash | 6 | RT | smoke passed |
| 79 | ten-pin-bowling | Ten Pin Bowling | 7 | AS | smoke passed |
| 80 | cheese-dash | Cheese Dash | 5 | RT | smoke passed |
| 81 | topping-memory | Topping Memory | 3 | OT | smoke passed |
| 82 | spike-flap | Spike Flap | 5 | RT | smoke passed |
| 83 | hot-potato | Hot Potato | 4 | RT | smoke passed |
| 84 | dots-and-boxes | Dots and Boxes | 2 | GT | smoke passed |
| 85 | flow-hoops | Flow Hoops | 9 | RP | smoke passed |
| 86 | carrom | Carrom | 10 | AS | smoke passed |
| 87 | hoop-flap | Hoop Flap | 5 | RT | smoke passed |
| 88 | spike-grid | Spike Grid | 8 | RP | smoke passed |
| 89 | dice-sheet-2 | Dice Sheet 2 | 3 | CD | smoke passed |
| 90 | reversi | Reversi | 2 | GT | smoke passed |
| 91 | road-dodge | Lane Swerve | 5 | RT | smoke passed |
| 92 | shut-the-box | Shut the Box | 3 | CD | smoke passed |
| 93 | stampede | Boulder Leap | 5 | RT | smoke passed |
| 96 | fleet-hunt | Fleet Hunt | 2 | GT | smoke passed |
| 97 | animal-quiz | Animal Quiz | 3 | OT | smoke passed |
| 98 | car-clash | Car Clash | 10 | RP | smoke passed |
| 99 | wobble-stack | Wobble Stack | 9 | RP | smoke passed |
| 100 | power-kick-golf | Power Kick Golf | 7 | AS | smoke passed |
| 101 | brick-rally | Brick Rally | 9 | RP | smoke passed |
| 102 | table-tennis | Table Tennis | 9 | RP | smoke passed |
| 103 | four-in-a-row | Four in a Row | 1 | GT | smoke passed |
| 104 | bumper-arena | Bumper Arena | 9 | RP | smoke passed |
| 105 | cash-grab | Cash Grab | 4 | RT | smoke passed |
| 106 | pinball-duel | Pinball Duel | 10 | RP | smoke passed |
| 107 | star-catcher | Comet Swoop | 8 | RP | smoke passed |
| 108 | mini-soccer | Mini Soccer | 10 | RP | smoke passed |
| 109 | beat-match | Beat Match | 6 | RT | smoke passed |
| 110 | fruit-slash | Fruit Slash | 4 | RT | smoke passed |
| 111 | beach-ball | Otter Splash | 9 | RP | smoke passed |
| 112 | hoops-duel | Hoops Duel | 10 | RP | smoke passed |
| 113 | blade-toss | Blade Toss (rules unclear, B10-4) | 10 | RP | smoke passed |
| 115 | ice-waddle | Ice Waddle | 8 | RP | smoke passed |

## Batch 1 detail (B4, 2026-12-14)

Rules = `rules/<id>.md` written (B1). Core = `two-player-core/src/games/<id>-<slug>` with tests (B2). View = `two-player/src/games/<id>-<slug>` with render tests (B3). Registered = entry in `two-player/src/catalog/entries.ts`, resolved by the loader and listed under its archetype tab (B4). Smoke = `e2e/batch-01.spec.ts`: both modes at 390x844 with scripted per-seat input, no console error, page error or outside request. "result" means the match reached its result screen inside 60 s; "60 s" means the time limit ended the run with the game still healthy. Evidence: `.agents/resources/2026-12-14/two-player-pack/b01/B4/`.

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 33 | Tic Tac Toe | GT | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 103 | Four in a Row | GT | yes | yes | yes | yes | pass (result) | pass (result) |
| 67 | Snakes & Ladders | CD | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 35 | Pair Flip | CD | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 31 | Tug of War | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 37 | Rock Paper Scissors | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 4 | Shape Snap | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 56 | Quick Math | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 73 | Air Hockey | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 25 | Cliff Cannons | AS | yes | yes | yes | yes | pass (60 s) | pass (result) |

Smoke run: 20 of 20 passed in 13.7 minutes (`B4/batch-01-playwright.txt`). The "60 s" rows use scripted inputs that do not play to win (random-ish squares, plain rolls, unguided card flips, uneven bar stops), so a long match is not expected; the per-game unit and render tests cover the full result paths.

## Batch 2 detail (B4, 2026-12-14)

Same columns and terms as the batch 1 table. Smoke = `e2e/batch-02.spec.ts` (drivers in `e2e/batch-02/`): both modes at 390x844 with scripted per-seat touch (each tap held 90 ms), no console error, page error or outside request. Evidence: `.agents/resources/2026-12-14/two-player-pack/b02/B4/` (`batch-02-playwright.txt`, `screenshots/`).

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 9 | Super Tic Tac Toe | GT | yes | yes | yes | yes | pass (result) | pass (result) |
| 45 | Checkers | GT | yes | yes | yes | yes | pass (result; re-run after the top-seat board turn fix, B02-6) | pass (60 s, final round ended; re-run after fix) |
| 90 | Reversi | GT | yes | yes | yes | yes | pass (result) | pass (result) |
| 58 | Mancala | GT | yes | yes | yes | yes | pass (60 s, final round ended) | pass (result) |
| 84 | Dots and Boxes | GT | yes | yes | yes | yes | pass (result) | pass (result) |
| 55 | Bubble Nim | GT | yes | yes | yes | yes | pass (result) | pass (result) |
| 64 | Dot Bloom | GT | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 6 | Wall Dash | GT | yes | yes | yes | yes | pass (result) | pass (result) |
| 74 | Chess | GT | yes | yes | yes | yes | pass (60 s) | pass (result) |
| 96 | Fleet Hunt | GT | yes | yes | yes | yes | pass (60 s) | pass (result) |

Smoke run: 20 of 20 passed in 14.6 minutes (`B4/batch-02-playwright.txt`). The "60 s" rows ran to the time limit with the game still healthy (the scripted inputs do not play to win, and these games need more moves than fit in a minute at the tap rate); "final round ended" rows were at the round-end banner of the deciding round when the limit hit. The unit and render tests cover the full result paths.

Defect fixed in B4: Super Tic Tac Toe lost the finger id on every per-frame redraw, so a real press and lift never placed a mark (B02-4 in `decisions.md`). The first smoke run, with instant taps, did not show it; held taps did.

## Batch 3 detail (B4, 2026-12-14)

Same columns and terms as the batch 1 table. Smoke = `e2e/batch-03.spec.ts` (drivers in `e2e/batch-03/`): both modes at 390x844 with scripted per-seat touch (each tap held 90 ms), no console error, page error or outside request, and observable progress: the spec counts the different states the match reports through its data attributes (at least 3 per run, the `states=` figure in the log) and, for the two deduction games, requires the pick phase to be left. A tap that lands on a control the game ignores no longer counts. Evidence: `.agents/resources/2026-12-14/two-player-pack/b03/B4/` (`batch-03-playwright.txt`, `screenshots/`).

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 10 | Dice Sheet | CD | yes | yes | yes | yes | pass (result) | pass (60 s) |
| 89 | Dice Sheet 2 | CD | yes | yes | yes | yes | pass (result) | pass (60 s) |
| 92 | Shut the Box | CD | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 26 | Backgammon | CD | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 1 | Card Chase | CD | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 2 | Mystery Faces | OT | yes | yes | yes | yes | pass (result) | pass (result) |
| 97 | Animal Quiz | OT | yes | yes | yes | yes | pass (result) | pass (result) |
| 81 | Topping Memory | OT | yes | yes | yes | yes | pass (result) | pass (result) |
| 7 | Tri-Match | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 13 | Common Symbol | RT | yes | yes | yes | yes | pass (result) | pass (result) |

Smoke run (fix round 1, one run of the whole spec): 20 of 20 passed in 15.5 minutes. The "60 s" rows ran to the time limit with the game still healthy and moving (46 to 76 different states seen): the long-match games (Backgammon, Card Chase, Dice Sheet and Shut the Box vs Bot, Shut the Box vs Friend) need more moves than fit in a minute at the touch rate. The unit and render tests cover the full result paths. Registered games sit under their archetype tab: Cards & dice gains 5 games (7 in all), Reaction gains 2 (6 in all), and Other lists 3. The catalog now holds 30 games.

Defect fixed in fix round 1: Animal Quiz could not be played by touch. `useCardTaps` rebuilt its gesture sink on every render (the callback was a fresh arrow each time), so a re-render while the finger was down made the new sink forget the finger and drop the lift: no card was ever selected and Confirm stayed disabled. The sink now reads the layout and the callback through a ref and only `enabled` rebuilds it (B03-4 in `decisions.md`; new test `useCardTaps.test.tsx`, which fails without the fix). The first B4 smoke had called this game passing because it only counted taps sent; the spec now measures state change (B03-5). With the fix Animal Quiz plays to a result in both modes.

## Batch 4 detail (B4, 2026-12-14)

Same columns and terms as the batch 1 table. Smoke = `e2e/batch-04.spec.ts` (drivers in `e2e/batch-04/`): both modes at 390x844 with scripted per-seat touch, no console error, page error or outside request, at least 3 different states reported through the match's data attributes, and the game's own score readout (points, grabs, passes, painted cells, banked value) above zero at some point (`best-score=` in the log, B04-4). Evidence: `.agents/resources/2026-12-14/two-player-pack/b04/B4/` (`batch-04-playwright.txt`, `screenshots/`). #105 Cash Grab needs 4 touch points; every other game of the batch needs 2.

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 34 | Palm Slap | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 42 | Sushi Snatch | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 43 | Mole Pop | RT | yes | yes | yes | yes | pass (60 s) | pass (result) |
| 47 | Gem Snatch | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 70 | Gobble Gators | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 72 | Sumo Tap | RT | yes | yes | yes | yes | pass (60 s, bout 2 of the match under way) | pass (result) |
| 76 | Splat Race | RT | yes | yes | yes | yes | pass (60 s, round 2 under way) | pass (60 s, round 2 under way) |
| 83 | Hot Potato | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 105 | Cash Grab | RT | yes | yes | yes | yes | pass (60 s, round 2 under way) | pass (60 s, round 2 under way) |
| 110 | Fruit Slash | RT | yes | yes | yes | yes | pass (60 s) | pass (60 s) |

Smoke run: 20 of 20 passed in 17.7 minutes (`B4/batch-04-playwright.txt`). Eight runs reached a result screen only on the time limit ("60 s"): Mole Pop vs Friend (first to 30 needs more than a minute at this tap rate), Sumo Tap vs Friend (three bouts of about 15 s with the scripted push alternating), Splat Race (a round is 45 s, a match up to three), Cash Grab (30 s rounds, best of three) and Fruit Slash (first to 10 with only the fruit icons scoring, and about a third of the icons are fruit). The game was healthy and scoring in each (the `best-score=` and `states=` figures are in the log). The unit and render tests of each game cover its full result paths.

Defects found: none in a game folder. The first run of the Palm Slap driver misread which seat was the attacker (it assumed document order); that was a driver error, fixed in the driver. #34 Palm Slap is dominated by the first attacker (seat 1 wins about 74% in bot-vs-bot): the rematch swaps the first attacker (B04-8, pinned by `test/palm-slap-rematch.test.ts`); no rules change was made.

Registered games sit under the Reaction tab, which now lists 16 games (the catalog holds 40).

## Batch 5 detail (B4, 2026-12-15)

Same columns and terms as the batch 1 table. Smoke = `e2e/batch-05.spec.ts` (drivers in `e2e/batch-05/`): both modes at 390x844 with scripted per-seat touch, no console error, page error or outside request, at least 3 different states reported through the match's data attributes, and the game's own score readout (chops, hit total, points, wheelie steps, reel points, cheese, seconds survived, baskets, cleared hazards) above zero at some point (`best-score=` in the log, B05-21). Evidence: `.agents/resources/2026-12-14/two-player-pack/b05/B4/` (`batch-05-playwright.txt`, `screenshots/`, checks). #57 Timber Tap and #69 Wheelie need 4 touch points (two pointers per seat); every other game of the batch needs 2.

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 57 | Timber Tap | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 59 | Hammer Strike | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 61 | Block Hop | RT | yes | yes | yes | yes | pass (60 s, round 2 under way; console fix B05-22) | pass (60 s, round 2 under way; console fix B05-22) |
| 69 | One-Wheel Wonder (rules unclear, B05-3) | RT | yes | yes | yes | yes | pass (result) | pass (60 s, round 1 not decided: both bikes at the cap) |
| 77 | Reel Race (rules unclear, B05-5) | RT | yes | yes | yes | yes | pass (60 s, first to 25 not reached) | pass (result) |
| 80 | Cheese Dash | RT | yes | yes | yes | yes | pass (60 s) | pass (result) |
| 82 | Spike Flap | RT | yes | yes | yes | yes | pass (result) | pass (60 s, 2 to 1 after three rounds) |
| 87 | Hoop Flap | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 91 | Lane Swerve | RT | yes | yes | yes | yes | pass (result) | pass (60 s, 2 to 0 up, round 3 under way) |
| 93 | Boulder Leap | RT | yes | yes | yes | yes | pass (result) | pass (60 s, round 1 drawn at the 60 s cap, round 2 starting) |

Smoke run: 20 of 20 passed in 14.9 minutes (`B4/batch-05-playwright.txt`). The "60 s" rows ran to the time limit with the game healthy and scoring (the `states=` and `best-score=` figures are in the log): Block Hop rounds are 30 s and a match is best of 3, Reel Race vs Friend needs 25 points from scripted casts, Cheese Dash vs Friend needs 5 cheese for one seat while the other holds blindly, and the three survival games vs Bot (82, 91, 93) are decided round by round against a level 2 bot that rarely fails (in #93 both runners lived to the 60 s cap, a drawn round). The unit and render tests of each game cover its full result paths.

Defects found and fixed in a game folder: #61 Block Hop drew a negative-width `rect` for a sliver of trimmed overhang, which logged a console error (B05-22). #77 Reel Race's "Tap to cast" label sat on the rod and was clipped at the outer edge of the top seat; it now sits in the inner corner of each seat (`reelRace.css`). #69 Wheelie hard against hard drew all 50 bot-vs-bot matches; the hard bot now slips rarely, so about a third are decided (B05-14). Known deviation: a drawn round in #82, #91 and #93 counts as played, it is not replayed as the rules files say (B05-15).

Registered games sit under the Reaction tab, which now lists 26 games (the catalog holds 50).

## Batch 6 detail (B4, 2026-12-15)

Same columns and terms as the batch 1 table. Smoke = `e2e/batch-06.spec.ts` (drivers in `e2e/batch-06/`: `holds.ts` for held-finger games 17, 50, 78; `timing.ts` for 30, 109, 21, 20; `aims.ts` for 38, 3, 18; `probes.ts`, `kit.ts`): both modes at 390x844 with scripted per-seat touch, no console error, page error or outside request, at least 3 different states reported through the match's data attributes, and the seats' own figure above zero (`states=` and `best-score=` in the log). Evidence: `.agents/resources/2026-12-14/two-player-pack/b06/B4/` (`batch-06-playwright.txt`, `screenshots/`: one mid-game frame per game and mode, plus a result frame where the match ended). Decisions: B06-1 to B06-19 in `decisions.md`.

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 17 | Track Racers | RT | yes | yes | yes | yes | pass (result, 2 to 0) | pass (result, 2 to 0) |
| 30 | Knife Toss | RT | yes | yes | yes | yes | pass (60 s, no round decided yet) | pass (result) |
| 50 | Bow Rush | RT | yes | yes | yes | yes | pass (60 s, first to 70 not reached) | pass (60 s, first to 70 not reached) |
| 78 | Castle Smash (rules unclear, B06-5) | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 109 | Beat Match | RT | yes | yes | yes | yes | pass (result) | pass (result) |
| 21 | Flip Runner (rules unclear, B06-7) | RP | yes | yes | yes | yes | pass (result, 3 to 0) | pass (60 s, 1 to 0 in rounds, match under way) |
| 20 | Quick Shot | AS | yes | yes | yes | yes | pass (result) | pass (result) |
| 38 | Spot Kicks | AS | yes | yes | yes | yes | pass (result) | pass (result) |
| 3 | Snow Fight | AS | yes | yes | yes | yes | pass (result, 2 to 0) | pass (result, 2 to 0) |
| 18 | Bullseye Bow | AS | yes | yes | yes | yes | pass (result) | pass (result) |

Smoke run (fix round 1, last of two full runs, both 20 of 20): passed in 14.6 minutes (`B4/batch-06-playwright.txt`). The "60 s" rows ran to the time limit with the game healthy and scoring: Bow Rush needs 70 targets and the scripted seats reach about 45 to 50 in a minute, Knife Toss vs Friend had no round decided (the loose second seat clashes), and the Flip Runner bot run was still in its first-to-3 match. Which runs end in a result varies a little from run to run with machine load (Snow Fight reached a result in this run and ran to 60 s in the other); every run passes either way. Fix round 1 made the Beat Match driver adapt to load (B06-19).

Defects found: none in a game folder during B4. Catalog split per batch (B06-16) so `entries.ts` stays under the 800-line cap.

Registered games sit under these tabs of the home: Reaction 31 (adds 17, 30, 50, 78, 109), Physics 2 (adds 21), Aim 5 (adds 3, 18, 20, 38). The catalog holds 60 games.

## Batch 7 detail (B4, 2026-12-15)

Same columns and terms as the batch 1 table. Smoke = `e2e/batch-07.spec.ts` (drivers in `e2e/batch-07/`: `putts.ts` for 8, 75, 100; `swipes.ts` for 11, 60, 79, 23, 44; `sling.ts` for 68; `rocket.ts` for 49; `probes.ts`, `kit.ts`): both modes at 390x844 with scripted per-seat touch, no console error, page error or outside request, at least 3 different states reported through the match's data attributes, and the first seat's own figure above zero (`states=` and `best-score=` in the log). A match that ends early needs only 1 input. Evidence: `.agents/resources/2026-12-14/two-player-pack/b07/B4/` (`batch-07-playwright.txt`, `screenshots/`: one mid-game frame per game and mode, plus a result frame where the match ended; check logs). Decisions: B07-1 to B07-17 in `decisions.md`. #49 Rocket Barrage needs 2 touch points (both seats fire at once); every other game of the batch needs 1.

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 8 | Putt Shot | AS | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 11 | Cup Toss | AS | yes | yes | yes | yes | pass (60 s, no cups cleared yet) | pass (result) |
| 23 | Dart Board | AS | yes | yes | yes | yes | pass (60 s) | pass (result) |
| 44 | Bamboo Slice | AS | yes | yes | yes | yes | pass (result) | pass (result) |
| 68 | Glacier Flick | AS | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 75 | Mini Golf | AS | yes | yes | yes | yes | pass (result) | pass (60 s) |
| 79 | Ten Pin Bowling | AS | yes | yes | yes | yes | pass (result) | pass (result) |
| 100 | Power Kick Golf | AS | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 60 | Bag Toss | AS | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 49 | Rocket Barrage (rules unclear, B07-12) | AS | yes | yes | yes | yes | pass (result) | pass (result) |

Smoke run: 20 of 20 passed in 17.7 minutes (`B4/batch-07-playwright.txt`). Nine runs reached a result screen; eleven ran to the 60 s limit with the game healthy and the seats taking input (`states=` 22 to 317, `best-score=` above 0 in each): the long-match games (Putt Shot, Power Kick Golf, Sling Puck, Bag Toss, Cup Toss and Dart Board vs Friend, Mini Golf vs Bot) need more turns than fit in a minute at the scripted pace, and the second seat of a friend match plays short on purpose. The unit and render tests of each game cover its full result paths.

Defects found: none in a game or core folder. Driver errors fixed on the way: the loose second seat of a friend match first used swipes that the cores refuse (too slow), which stalled that seat to its turn timer; and one Mini Golf vs Bot run ended after 2 inputs because the bot won the first two holes, so the spec now asks for 1 input when the match ended. The home test count and the Aim tab list were updated (70 games; Aim holds 15).

Registered games sit under the Aim tab of the home, which now lists 15 games (adds 8, 11, 23, 44, 49, 60, 68, 75, 79, 100). The catalog holds 70 games.

## Batch 8 detail (B4, 2026-12-15)

Same columns and terms as the batch 1 table. Smoke = `e2e/batch-08.spec.ts` (drivers in `e2e/batch-08/`: `sticks.ts` for the virtual-stick games 29, 53, 63, 107, 115; `drivers.ts` for 24, 41, 46, 54, 65, 88; `probes.ts`, `kit.ts`): both modes at 390x844 with scripted per-seat touch (both seats' thumbs in one touch event), no console error, page error or outside request, at least 3 different states reported through the match's data attributes, and at least 3 different readings of the first seat's own piece (2 for Cab Dash, whose probe is lane and air time, and for Cracking Ice, whose rounds end in 3 to 5 passes) (`states=` and `own-readings=` in the log, B08-16). Evidence: `.agents/resources/2026-12-14/two-player-pack/b08/B4/` (`batch-08-playwright.txt`, `screenshots/`: one mid-game frame per game and mode, plus the result frame when the match ended; checks). Every game needs 2 touch points (B08-15).

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 24 | Court Hop | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 29 | Spinner Bowl | RP | yes | yes | yes | yes | pass (60 s, 1 to 0 in rounds, next round under way) | pass (60 s, bot 2 to 0 up) |
| 41 | Shield Fleet (rules unclear, B08-4) | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 46 | Crab Volley | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 53 | Crown Chase | RP | yes | yes | yes | yes | pass (60 s, 1 to 0 in rounds, round 2 under way) | pass (result) |
| 54 | Fish Dash | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 63 | Cracking Ice | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 65 | Cab Dash | RP | yes | yes | yes | yes | pass (60 s, 1 to 0 in races, race 2 under way) | pass (60 s, bot 1 to 0 up, race 2 under way) |
| 88 | Spike Grid | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 107 | Comet Swoop (rules unclear, B08-5) | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 115 | Ice Waddle | RP | yes | yes | yes | yes | pass (result) | pass (60 s, bot ahead at the round-end banner) |

Smoke run: 22 of 22 passed in 15.6 minutes (`B4/batch-08-playwright.txt`; a second full run passed 22 of 22 in 15.3 minutes, `B4/batch-08-playwright-run2.txt`; `batch-08-playwright-run1.txt` is a copy of the first). Sixteen runs reached a result screen; six ran to the 60 s limit with the game healthy and the seats taking input (`states=` 48 to 96): Spinner Bowl and Cab Dash in both modes (rounds and races are longer than the scripted pace needs), Crown Chase vs Friend (15 s of hold time per round) and Ice Waddle vs Bot (first to 30 fish). The unit and render tests of each game cover its full result paths. The bots win most scripted runs because the scripted seat only steers or sways.

Defects found: none in a game or core folder. Balance items for the owner (B08-14): hard against hard draws often in 65 Cab Dash, 88 Spike Grid and 54 Fish Dash.

Registered games sit under the Physics tab of the home, which now lists 13 games (adds 24, 29, 41, 46, 53, 54, 63, 65, 88, 107, 115). The catalog holds 81 games. In-shell screenshots now exist for both modes of 53 Crown Chase and 54 Fish Dash.

## Batch 9 detail (B4, 2026-12-15)

Same columns and terms as the batch 1 table. Smoke = `e2e/batch-09.spec.ts` (drivers in `e2e/batch-09/`: `steer.ts` for the virtual-stick games 40, 48, 52, 104, 111; `drivers.ts` for 19, 99, 51, 85, 101, 102; `probes.ts`): both modes at 390x844 with scripted per-seat touch (both seats' thumbs in one touch event), no console error, page error or outside request, at least 3 different states reported through the match's data attributes, and at least 3 different readings of the first seat's own piece (`states=` and `own-readings=` in the log, B09-13). 40 Tank Duel also runs with four touch points reported (two sticks), as one extra case per mode. Evidence: `.agents/resources/2026-12-14/two-player-pack/b09/B4/` (`batch-09-playwright.txt` is the final full run, 24 of 24 in 16.5 minutes; `checks.txt` has the unit, typecheck, build, biome, registry and max-lines results; and one mid-game frame per game and mode, plus the result frame when the match ended). Touch points: 1 for 19 and 99, 4 for 40 (one-stick fallback below that, B09-3), 2 for the rest (B09-12).

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 19 | Critter Stack | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 40 | Tank Duel | RP | yes | yes | yes | yes | pass (result, one-stick: all rounds drawn; two sticks: result) | pass (result; also two sticks) |
| 48 | Cop and Robber | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 51 | Frog Flies (rules unclear, B09-4) | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 52 | Beetle Ball | RP | yes | yes | yes | yes | pass (60 s, 1 to 0 in goals) | pass (result) |
| 85 | Flow Hoops (rules unclear, B09-5) | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 99 | Wobble Stack | RP | yes | yes | yes | yes | pass (result) | pass (60 s, round 3 under way, bot 1 to 0 up in rounds) |
| 101 | Brick Rally | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 102 | Table Tennis | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 104 | Bumper Arena | RP | yes | yes | yes | yes | pass (result) | pass (60 s, seat 1 1 to 0 up in rounds) |
| 111 | Otter Splash | RP | yes | yes | yes | yes | pass (result) | pass (result) |

Smoke run: 24 of 24 passed (22 cases for the eleven games, plus 2 for the two-stick Tank Duel). Twenty-one runs reached a result screen; three ran to the 60 s limit with the game healthy and the seats taking input (52 vs Friend, 99 vs Bot and 104 vs Bot; `states=` 9 to 133 over all runs). The unit and render tests of each game cover the full result paths. The bots win most scripted runs because the scripted seat only steers, sways or taps simply.

Defects found: one in a view folder, fixed with the smallest change (B09-10): 102 Table Tennis showed the rival's racket half cut by the view's edge at the shell's centre strip; it now fades out near that edge. Two rules files were corrected to match the code (`rules/102.md`, `rules/51.md`, B09-6 and B09-4). Balance item for the owner (B09-15): 40 Tank Duel one-stick vs Friend with two scripted tanks that drive at each other drew every round.

Registered games sit under the Physics tab of the home, which now lists 24 games (adds 19, 40, 48, 51, 52, 85, 99, 101, 102, 104, 111). The catalog holds 92 games.

## Batch 10 detail (B4, 2026-12-15)

Same columns and terms as the batch 1 table. Smoke = `e2e/batch-10.spec.ts` (drivers in `e2e/batch-10/`: `aim.ts` for the turn games 27, 36, 86; `real.ts` for 108, 112, 39 (virtual sticks), 62, 66 (taps), 106 (flipper taps), 113 (swipes) and 98 (buttons); `probes.ts`): both modes at 390x844 with scripted per-seat touch (both seats' fingers in one touch event), no console error, page error or outside request, at least 3 different states reported through the match's data attributes, and at least 3 different readings of the first seat's own piece (`states=`, `own-readings=` and `last-own=` in the log, B10-13). 106 Pinball Duel and 98 Car Clash also run with four touch points reported (two thumbs per seat), as extra cases per mode. Evidence: `.agents/resources/2026-12-14/two-player-pack/b10/B4/` (`batch-10-playwright.txt` is the final full run, 26 of 26 in 23.5 minutes; `checks.txt` has the unit, typecheck, build, biome, check:ci and registry results; and one mid-game frame per game and mode, plus the result frame when the match ended). Touch points: 1 for 36 and 86, 4 for 106 and 98 (fewer-finger fallbacks, B10-9), 2 for the rest (B10-12).

| id | game | arch | rules | core | view | registered | smoke vs Friend | smoke vs Bot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 27 | Flick Soccer | AS | yes | yes | yes | yes | pass (60 s, 0 to 0 after 9 flicks) | pass (result, bot won) |
| 36 | Pool 8 | AS | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 86 | Carrom | AS | yes | yes | yes | yes | pass (60 s) | pass (60 s) |
| 106 | Pinball Duel | RP | yes | yes | yes | yes | pass (60 s; also two thumbs) | pass (result, bot won; two thumbs: 60 s) |
| 108 | Mini Soccer | RP | yes | yes | yes | yes | pass (60 s, 0 to 0) | pass (60 s, 0 to 0) |
| 112 | Hoops Duel | RP | yes | yes | yes | yes | pass (60 s, 0 to 0) | pass (60 s, 0 to 0) |
| 113 | Blade Toss (rules unclear, B10-4) | RP | yes | yes | yes | yes | pass (60 s) | pass (result, bot won) |
| 62 | Rag Kick | RP | yes | yes | yes | yes | pass (60 s, 1 to 1 in goals) | pass (60 s, bot 2 to 0 up in goals) |
| 66 | Flip Wrestle | RP | yes | yes | yes | yes | pass (result) | pass (result) |
| 98 | Car Clash | RP | yes | yes | yes | yes | pass (result; hold Drive: result) | pass (result; hold Drive: result) |
| 39 | Circuit Cars | RP | yes | yes | yes | yes | pass (60 s, car on lap 7 of 7) | pass (result, bot won) |

Smoke run: 26 of 26 passed (22 cases for the eleven games, plus 4 for the two-thumb Pinball Duel and the hold-Drive Car Clash). Ten runs reached a result screen; the other sixteen ran to the 60 s limit with the game healthy and the seats taking input (`states=` 16 to 288 and `own-readings=` 12 to 181 over all runs). The scripted seat only presses, pulls, steers, taps or swipes, so most 60 s runs end without a winner (the turn games and the pool, carrom and soccer matches are long); the bots win the runs that finish. The unit, typecheck, build, biome and check:ci results are in `checks.txt`: the two-player app tests (1466) and the core tests (5954) pass, `typecheck` and `check:ci` pass, `two-player` builds, and the registry tests have the one baseline failure (the Dart formatter test, `dart` is not on PATH).

Defects found: none in a game or core folder (the `helpers.testkit.ts` purity fix of 112 was already in the merged tree, B10-10). `e2e/boot.spec.ts` still asserts the batch 1 home and fails on every batch after the first (B10-14), so it is excluded from this batch's smoke run. Balance items for the owner (B10-11): 39 Circuit Cars seat 1 bias, 112 Hoops Duel first-server win at hard against hard, 113 Blade Toss constant throw power, 106 Pinball Duel slow drain with no input, and a possible seat 2 asymmetry in the match runner or bot-vs-bot harness.

Registered games sit under the Aim tab (adds 27, 36, 86; 18 games) and the Physics tab (adds 39, 62, 66, 98, 106, 108, 112, 113; 32 games) of the home. The catalog holds all 103 games.
