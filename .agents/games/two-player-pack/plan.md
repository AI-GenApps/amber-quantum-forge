# Two-player pack — research plan (2026-12-14)

Source: `.agents/references/2-player-games/` (115 games; 103 are 2P, 12 are 1P and out of scope). Reference app screenshots/videos are for study only; never ship them. All names, art, copy and UI are original.

Owner decisions: all 103 2P games; same-device split screen + vs bot (3 difficulty levels); offline only (no sign-in, no leaderboard, no cloud save, no migrations); online deferred; delivered as a gh stack of PRs (base shell PR + one PR per batch). Epic 30.

## Legend
Arch: GT grid-turn, CD card/dice-turn, RP real-time physics, RT reaction/tap race, AS aim-and-shoot turns, OT other. Cx: S/M/L. Bot: E scripted/reaction-delay, M heuristic, H minimax/search or physics planner. (?) = rules unclear from the description; check the PNGs/MP4 in `games/` before building and document the chosen variant.

## Games
| # | Ref title | Original name | Arch | Cx | Bot | B | Rules |
|---|---|---|---|---|---|---|---|
| 1 | OOPS! | Card Chase | CD | L | M | 3 | Draw cards to move 4 pawns round a track, bump rivals home, first home wins |
| 2 | Guess the Person | Mystery Faces | OT | M | M | 3 | Secret face; yes/no questions eliminate faces; guess first (pass-device) |
| 3 | Throw | Snow Fight | AS | M | M | 6 | Pull back/release to lob snowballs; HP to zero wins |
| 4 | Reflex Race | Shape Snap | RT | S | E | 1 | First to tap the shape matching (or absent from) the card |
| 6 | Barrier | Wall Dash | GT | M | H | 2 | Race pawn across, place walls to block; a path must always exist |
| 7 | Triple | Tri-Match | RT | M | E | 3 | Find 3-card sets, each feature all-same or all-different |
| 8 | Golf | Putt Shot | AS | M | M | 7 | Drag-aim to hole, 3 tries per hole, fewest strokes |
| 9 | Ultimate Tic Tac Toe | Super Tic Tac Toe | GT | M | M | 2 | 3x3 of boards; your cell picks the rival's next board |
| 10 | Yazy Classic | Dice Sheet | CD | M | M | 3 | 5 dice, up to 3 rolls, fill a combo scoresheet |
| 11 | Cup Pong | Cup Toss | AS | M | M | 7 | Swipe-throw into cups; clear yours first |
| 13 | Find Match | Common Symbol | RT | S | E | 3 | Tap the one shared symbol first; first to 10 |
| 17 | Slot Cars | Track Racers | RT | M | E | 6 | Hold to accelerate round a loop; ease off in curves |
| 18 | Archery | Bullseye Bow | AS | M | M | 6 | Drag-aim with wind, inner rings score more, 3 rounds |
| 19 | Animal Stack | Critter Stack | RP | M | M | 9 | Alternate dropping shapes on a platform; knock one off and lose |
| 20 | Target Practice | Quick Shot | AS | S | E | 6 | Tap to lock aim, tap to fire; small targets 2x; first to 10 |
| 21 | Gravity Run | Flip Runner | RP | M | E | 6 | Tap flips gravity while auto-running; don't fall (?) |
| 23 | Darts | Dart Board | AS | M | M | 7 | 301 down, exact finish |
| 24 | Tennis | Court Hop | RP | M | M | 8 | Tap to jump and hit; centre hits are fast |
| 25 | Cannon Duel | Cliff Cannons | AS | M | M | 1 | Timing-bar aim plus wind; first to 3 hits |
| 26 | Backgammon | Backgammon | CD | L | H | 3 | Standard rules, bar, hit, bear-off |
| 27 | Soccer Pool | Flick Soccer | AS | L | M | 10 | Turn-based flick of discs at a ball into a goal |
| 29 | Spin War | Spinner Bowl | RP | M | E | 8 | Steer a spinner, knock the rival out of a bowl; 4 points |
| 30 | Knife Thrower | Knife Toss | RT | S | E | 6 | Stick knives in a spinning log, avoid knives; first to 20 |
| 31 | Pull the Rope | Tug of War | RT | S | E | 1 | Tap-mash to drag the flag over the line |
| 33 | Tic Tac Toe | Tic Tac Toe | GT | S | H | 1 | Classic 3x3 |
| 34 | Hand Slap | Palm Slap | RT | S | M | 4 | Attacker slaps, defender dodges; first to 5 |
| 35 | Memory | Pair Flip | CD | S | E | 1 | Flip two cards for pairs; bot memory decays |
| 36 | Pool | Pool 8 | AS | L | H | 10 | Pot own group then the 8; cue physics |
| 37 | Rock Paper Scissors | Rock Paper Scissors | RT | S | E | 1 | Choose before the hand stops; first to 3 |
| 38 | Penalty Kicks | Spot Kicks | AS | S | M | 6 | Swipe to kick or dive; first to 5 |
| 39 | Racing Cars | Circuit Cars | RP | L | M | 10 | Joystick top-down racing, 7 laps, waypoint AI |
| 40 | Tanks | Tank Duel | RP | M | M | 9 | Move + shoot sticks per seat (1-stick fallback) |
| 41 | Ship Battle | Shield Fleet | RP | S | E | 8 | Slide a shield to block cannon shots (?) |
| 42 | The Last Sashimi | Sushi Snatch | RT | S | E | 4 | Tap food; 1/3 points, mistakes -1; first to 15 |
| 43 | Whack a Mole | Mole Pop | RT | S | E | 4 | Hit only your colour; first to 30 |
| 44 | Shuriken Bamboo | Bamboo Slice | AS | M | M | 7 | Swipe a spinning star to cut the rival's canes |
| 45 | Checkers | Checkers | GT | M | H | 2 | Draughts, forced capture |
| 46 | Crabby Volley | Crab Volley | RP | M | M | 8 | Volley, ball must land in rival field; 5 points |
| 47 | Light Fingers | Gem Snatch | RT | S | E | 4 | Grab the gem first; false start loses; first to 5 |
| 48 | Guard and Thief | Cop and Robber | RP | M | M | 9 | Thief gathers coins, guard chases |
| 49 | Explosive Festival | Rocket Barrage | AS | M | M | 7 | Fire rockets at the rival's half (?) |
| 50 | Archery Master | Bow Rush | RT | M | E | 6 | Load and fire fast, race to 70 targets |
| 51 | Sticky Tongues | Frog Flies | RP | M | M | 9 | Tongue-catch a fly, dodge rival strikes (?) |
| 52 | Dung Battle | Beetle Ball | RP | M | M | 9 | Roll the ball to your base, avoid hazards |
| 53 | King of the Yard | Crown Chase | RP | M | M | 8 | Hold the crown for the timer, avoid tags |
| 54 | Piranha Rush | Fish Dash | RP | M | E | 8 | Flee a chasing wall, avoid obstacles |
| 55 | Pop It | Bubble Nim | GT | S | H | 2 | Press any run in a row; last bubble loses |
| 56 | Math Quiz | Quick Math | RT | S | E | 1 | First correct answer scores; wrong gives rival a point; first to 10 |
| 57 | Lumber Jack | Timber Tap | RT | S | E | 5 | Tap sides to chop, dodge branches |
| 58 | Mancala | Mancala | GT | M | H | 2 | Sow counter-clockwise, captures, extra turns |
| 59 | Hammer Hit | Hammer Strike | RT | S | E | 5 | Stop the needle at the line; best of 3 |
| 60 | Cornhole | Bag Toss | AS | M | M | 7 | Throw bags at the hole, knock rival bags off |
| 61 | Chicken Jump | Block Hop | RT | M | E | 5 | Time jumps to stack blocks; centre scores |
| 62 | Ballgames Physics | Rag Kick | RP | L | M | 10 | Floppy players kick a ball between posts |
| 63 | Broken Tiles | Cracking Ice | RP | M | M | 8 | Tiles break when stepped on; last standing |
| 64 | Color Wars | Dot Bloom | GT | M | M | 2 | Grow own dots; at 4 they burst and capture |
| 65 | Taxi Race | Cab Dash | RP | M | E | 8 | Swipe lanes/jump through traffic, race |
| 66 | Wrestle | Flip Wrestle | RP | L | M | 10 | Floppy jump-wrestling; push rival down |
| 67 | Snakes & Ladders | Snakes & Ladders | CD | S | E | 1 | Roll and move |
| 68 | Sling Puck | Glacier Flick | AS | M | M | 7 | Flick all pucks into the rival's zone |
| 69 | Wheelie | One-Wheel Wonder | RT | S | E | 5 | Hold throttle to balance, longest wins (?) |
| 70 | Happy Hippos | Gobble Gators | RT | S | E | 4 | Tap to eat balls: own +2, rival -1; first to 50 |
| 72 | Sumo | Sumo Tap | RT | S | E | 4 | Tap-mash to push rival out |
| 73 | Air Hockey | Air Hockey | RP | M | M | 1 | Paddle drag, puck physics, 3 goals |
| 74 | Chess | Chess | GT | S | H | 2 | Reuse @web-games/chess-core rules + AI |
| 75 | Mini Golf | Mini Golf | AS | M | M | 7 | Obstacle holes; win by 2 |
| 76 | Paint Fight | Splat Race | RT | S | E | 4 | Cover the screen in your colour in 45 s |
| 77 | Unfair Fishing | Reel Race | RT | S | E | 5 | Cast and reel; first to 25 (?) |
| 78 | Fatal Siege | Castle Smash | RT | M | E | 6 | Timed shots at advancing soldiers (?) |
| 79 | Bowling | Ten Pin Bowling | AS | M | M | 7 | Swipe ball, 10-pin scoring, 4 rounds |
| 80 | Rat Race | Cheese Dash | RT | M | E | 5 | Run, dodge paws, collect cheese |
| 81 | Pizza Memory | Topping Memory | OT | M | E | 3 | Watch topping order, rebuild it, ring the bell |
| 82 | Happy Birds | Spike Flap | RT | M | E | 5 | Flap through spikes, 3 lives |
| 83 | Hot Potato | Hot Potato | RT | S | E | 4 | Toss it across before it blows |
| 84 | Dots and Boxes | Dots and Boxes | GT | S | H | 2 | Draw lines, complete boxes, extra turn |
| 85 | Water Game | Flow Hoops | RP | M | M | 9 | Push water so rings go over pegs/hoop; first to 15 (?) |
| 86 | Carrom | Carrom | AS | L | H | 10 | Strike, pot pieces, queen cover rule |
| 87 | Flappy Jump | Hoop Flap | RT | M | E | 5 | Tap to jump and dunk; first to 10 |
| 88 | Spike Attacks | Spike Grid | RP | M | E | 8 | 4x4 floor, spikes sweep rows/cols, hide behind stones |
| 89 | 23 Yazy | Dice Sheet 2 | CD | M | M | 3 | Sheet variant of #10, shares its core (?) |
| 90 | Reversi | Reversi | GT | M | H | 2 | Flip lines; most discs wins |
| 91 | Road Dodge | Lane Swerve | RT | S | E | 5 | Steer to dodge obstacles |
| 92 | Shut the Box | Shut the Box | CD | S | M | 3 | Roll, flip tiles summing to the roll |
| 93 | Stampede | Boulder Leap | RT | S | E | 5 | Jump hazards from either side (?) |
| 96 | Sea Battle | Fleet Hunt | GT | M | H | 2 | Hidden fleets, guess shots (pass-device) |
| 97 | Guess the Animal | Animal Quiz | OT | S | M | 3 | Yes/no questions to find the animal (pass-device) |
| 98 | Crash It | Car Clash | RP | L | M | 10 | Drive/flip a car; hit the rival's head |
| 99 | Brainrot Stack | Wobble Stack | RP | S | M | 9 | Critter Stack engine, generic blob skin |
| 100 | Golf Football | Power Kick Golf | AS | M | M | 7 | Angle + hold-power kick into a hole |
| 101 | Brick Blast | Brick Rally | RP | M | M | 9 | Paddles keep balls alive; misses score for rival |
| 102 | Ping Pong | Table Tennis | RP | M | M | 9 | Paddle with spin, to 7 |
| 103 | 4 in a Row | Four in a Row | GT | S | H | 1 | Gravity drop, connect four |
| 104 | Traffic Jam | Bumper Arena | RP | M | M | 9 | Bumper cars, push rival into water |
| 105 | Money Grabber | Cash Grab | RT | M | E | 4 | Multi-touch drag money to your safe |
| 106 | Pinball | Pinball Duel | RP | L | M | 10 | Shared or mirrored table, flippers |
| 107 | Star Catcher | Comet Swoop | RP | M | E | 8 | Grab stars, avoid black holes; first to 7 (?) |
| 108 | Mini Soccer | Mini Soccer | RP | L | M | 10 | Joystick players, 90 s match |
| 109 | Disco Battle | Beat Match | RT | M | E | 6 | Rhythm taps; higher score wins |
| 110 | Fruit Duel | Fruit Slash | RT | S | E | 4 | Tap on cue; false starts penalised; first to 10 |
| 111 | Beach Ball | Otter Splash | RP | M | M | 9 | Volley over the net; first to 3 |
| 112 | Basket Ball | Hoops Duel | RP | L | M | 10 | One-on-one hoops |
| 113 | Sword Thrower | Blade Toss | RP | L | M | 10 | Throw blades at targets, parry incoming (?) |
| 115 | Frozen Beaks | Ice Waddle | RP | M | E | 8 | Slide on ice, avoid holes, first to 30 fish |

## Batches (one stacked PR each; base first)
| B | Theme | Games | Count |
|---|---|---|---|
| base | Shell + engine kits, no games | — | 0 |
| 1 | Proof batch, every archetype | 33, 103, 67, 35, 31, 37, 4, 56, 73, 25 | 10 |
| 2 | Grid-turn | 9, 45, 90, 58, 84, 55, 64, 6, 74, 96 | 10 |
| 3 | Cards, dice, deduction | 10, 89, 92, 26, 1, 2, 97, 81, 7, 13 | 10 |
| 4 | Fast reaction | 34, 42, 43, 47, 70, 72, 76, 83, 105, 110 | 10 |
| 5 | Tap/timing races | 57, 59, 61, 69, 77, 80, 82, 87, 91, 93 | 10 |
| 6 | Rhythm, simple aim, track | 17, 30, 50, 78, 109, 21, 20, 38, 3, 18 | 10 |
| 7 | Aim-and-shoot | 8, 11, 23, 44, 68, 75, 79, 100, 60, 49 | 10 |
| 8 | Arena physics, simple | 24, 29, 41, 46, 53, 54, 63, 65, 88, 107, 115 | 11 |
| 9 | Arena physics, medium | 40, 48, 51, 52, 85, 99, 19, 101, 102, 104, 111 | 11 |
| 10 | Hard physics | 27, 36, 86, 106, 108, 112, 113, 62, 66, 98, 39 | 11 |

Total 103.

## Shared shell and engine modules (base PR)
1. App shell: Preact router, catalog (id, name, arch, minTouchPoints, hasBot, batch), filter tabs by archetype, pre-game card (rules, vs Friend / vs Bot, bot difficulty), settings (sound, haptics, reduced motion, FPS cap), long-press exit tab, local tournament scoreboard (red/blue wins), Capacitor lifecycle (pause on background). Original look, not the reference app's.
2. Match controller: state machine setup → countdown → playing → round-end → match-end; rounds, points-to-win, rematch; seats P1 bottom, P2 top.
3. Split-screen layout: two seat regions with the top one rotated 180°, a safe-area-aware centre strip, a "pass the device" privacy overlay for hidden-info games. Portrait only (matches web-kit).
4. Input layer: pointer events per seat zone, multi-touch by pointerId, virtual joystick, drag-aim (pull-back vector + power), swipe detector, tap-mash counter, coordinate mirror for the rotated seat; `touch-action: none`, pointer capture, `overscroll-behavior: none`.
5. Loop and clock: fixed-step 60 Hz update + rAF render, injectable clock, seeded RNG (reuse @web-games/kit rng).
6. Grid-turn kit: board model, SVG grid renderer with highlights, turn controller.
7. Card/dice kit: seeded deck, dice roller, code-drawn card faces, scoresheet component.
8. Physics kit: small custom 2D engine (circles, AABB, segments, friction, restitution, substeps, CCD for fast balls). Ragdoll-lite only in batch 10.
9. Aim kit: trajectory preview, wind, timing bar, power/angle meters.
10. Reaction kit: random-delay cue scheduler, false-start detection.
11. Bot interface `Bot<S, A> = { pick(state, rng, level): A }` with adapters: minimax/alpha-beta (GT), heuristic scorer (CD/AS), scripted reactor with reaction-time distribution (RT/RP). 3 levels. Bots act through the same input/actions so they cannot cheat.
12. Feel: particles, screen shake, SFX via kit audio, haptics.
13. Test harness: rules cores are pure TS (no DOM); bot-vs-bot simulations; Playwright smoke per game with emulated multi-touch.

Architecture rule: each game = core (pure logic + bot, tested, in the core package) + view (Preact/SVG/Canvas in the app package). Shared variants share one core (10/89, 19/99; 8/75/100 share the aim+physics kit).

## Risks
- Multi-touch on phones (105, 40, 108, 39, 104, 106, 72, 31): limit 2 pointers per seat; 1-stick fallback for 40 and 108.
- Physics accuracy (36, 86, 27, 106, 112, 62, 66, 98, 113): substeps, CCD, fixed step; ragdoll games may use a simplified rigid avatar.
- Performance: Canvas for physics, SVG for UI/grid games; FPS cap + reduced effects.
- Hidden info (2, 96, 97): pass-device handoff screen.
- Unclear rules (?): 21, 41, 49, 51, 69, 77, 78, 85, 89, 93, 107, 113 — check PNG/MP4 before building and write the chosen variant down; simplify rather than guess.
- IP: generic names only (no Sorry!, Quoridor, SET, Battleship, Guess Who, Hungry Hippos, Whac-A-Mole, Connect Four, Pop It, 8 Ball Pool names); original art; no meme characters (99 uses generic blobs).
- Chess (74) reuses @web-games/chess-core; confirm its exports resolve from the new workspace.
- Audio on iOS WebView needs a user gesture; haptics via Capacitor Haptics.
