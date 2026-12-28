# Thumbfoolery UI audit and fix list (2026-12-22)

Method: one screenshot per game about 1.5 s into a vs Friend match at 390x844 and 360x640 (`apps-games/two-player/scripts/audit-shots.cjs`). Bot mode, result screens, animation and real devices were not audited. Owner approved groups A to D. Entries come from visual review: confirm each on screen before changing it.

## Out of scope
Game rules, bot behaviour, physics and world sizes (narrow playfields stay). Ids, slugs, storage keys, `data-testid` values, app id, URL.

## A. Broken (must fix)
- A1 small phones: pre-game Back button scrolled out of view and unreachable at 360x640 (12 games, e.g. tank-duel, flick-soccer, cop-and-robber, rocket-barrage, frog-flies). Shell fix.
- A1 dice-sheet, dice-sheet-2 (360x640): "Full house"/"Small r..." labels truncated, roll control partly off screen.
- A1 mystery-faces: Confirm off screen at 360x640; face cards 64x30 and too small to compare.
- A1 wall-dash: step targets 28x28 at 360x640 (aim for 44).
- A2 score bar covers play or piles up beside it: castle-smash, sushi-snatch, cracking-ice, shield-fleet, gobble-gators.
- A3 cracking-ice: "Draw / Round done" text white on white. air-hockey: centre line and circle appear twice. table-tennis: reads as two nets and two balls.
- A4 hints over art or jammed at the edge: splat-race, spinner-bowl, ice-waddle, snow-fight ("Throw 1 of 28" collides with health bars), sumo-tap, cheese-dash, pool-8, tank-duel.
- A5 boards barely visible: tic-tac-toe, super-tic-tac-toe.

## B. Consistency
- B6 vs Friend says "You"/"Rival": say Red/Blue there (vs Bot may say You/Bot). Seen in snow-fight, cup-toss, putt-shot, bullseye-bow, dart-board, cannon-duel, flick-soccer, pool-8, spot-kicks, rock-paper-scissors, flip-runner, circuit-cars, bamboo-slice, bow-rush, crown-chase, fish-dash, hammer-strike, bag-toss, castle-smash. Search the code for more.
- B7 one shared style for in-game score, turn prompt and hint. Do not repeat the score bar's match score inside a half; keep in-game numbers only when they show something else, and label them.
- B8 small or faint text and pips: all text at least 12 px on screen, readable contrast. Seen in mystery-faces, dice-sheet, bullseye-bow, card-chase, putt-shot, shield-fleet, rocket-barrage, crown-chase, bag-toss, cracking-ice, cop-and-robber, animal-quiz, car-clash, brick-rally, pinball-duel, star-catcher, beach-ball, hoops-duel, blade-toss, road-dodge, stampede, beat-match, bumper-arena, rag-kick, hammer-strike, dot-bloom (waiting board too dim), gem-snatch, fruit-slash, cab-dash, critter-stack, quick-shot.

## C. Menus
- C9 home: grid with a screenshot thumbnail per game, plus search by name. Keep category tabs and the tournament score.
- C10 pre-game card: three short "How to play" steps instead of the paragraph, for all 103 games, matching the real rules in `.agents/games/two-player-pack/rules/`.

## D. Art (code-drawn, original)
court-hop, spot-kicks, tug-of-war, cash-grab, flip-wrestle, hot-potato look like placeholders. Also blank dice in snakes-ladders, dice-sheet-2, shut-the-box.

## Smaller items
reel-race (players mostly off screen), bag-toss (no bag visible), rag-kick (faint hop buttons), four-in-a-row (no drop affordance), fleet-hunt (tiny ship tray), mini-golf (aim ring over prompt bar), palm-slap (labels straddle card border).
