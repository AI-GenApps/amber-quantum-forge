# Online game stage assessment

The Chess layout works for a centered board. Applying it unchanged to every game would hide play. **Common Symbol needs both cards. Eleven games use a partial field. Thirteen games have zero-height play surfaces until the online seat gets a flex parent.** Poker and Snakes & Ladders lose actions in landscape.

## Stage shapes

**G · 22** Grid or radial board. Center on the shorter axis after reserving any tray. Preserve native rows, columns and circles. Expand hit regions to cell edges. Use side space for tools in landscape.

tic-tac-toe, bubble-nim, reversi, four-in-a-row, super-tic-tac-toe, dots-and-boxes, bullseye-bow, dart-board, carrom, mole-pop, quick-shot, knife-toss, bow-rush, sumo-tap, spinner-bowl, spike-grid, wall-dash, checkers, dot-bloom, chess, card-chase, snakes-ladders.

**P · 35** Portrait field or lane. Fit the full playable extent uniformly to height and width. Let scenery extend, keep targets inside. Cap width on short screens, retain side space for thumb controls and map input to the same field.

cup-toss, critter-stack, flick-soccer, pool-8, bamboo-slice, bag-toss, sling-puck, mini-golf, ten-pin-bowling, wobble-stack, flip-runner, fish-dash, timber-tap, block-hop, cab-dash, reel-race, castle-smash, road-dodge, tug-of-war, circuit-cars, tank-duel, cop-and-robber, rocket-barrage, frog-flies, beetle-ball, crown-chase, rag-kick, brick-rally, bumper-arena, pinball-duel, star-catcher, mini-soccer, beach-ball, hoops-duel, ice-waddle.

**A · 18** Wide or adaptive scene. Use full width in portrait, centered slightly low for touch. Limit width in landscape by the height needed for actors and jumps. Keep a wide input surface and bind the controls to the scene.

palm-slap, mancala, snow-fight, putt-shot, cannon-duel, power-kick-golf, spot-kicks, hammer-strike, track-racers, wheelie, spike-flap, hoop-flap, stampede, hot-potato, fruit-slash, court-hop, flip-wrestle, car-clash.

**C · 9** Prompt and response. Give the prompt remaining space above a reachable answer tray. In landscape put reference and response side by side where needed. Keep large response targets and timers visible.

rock-paper-scissors, topping-memory, flow-hoops, beat-match, shape-snap, tri-match, common-symbol, gem-snatch, quick-math.

**D · 11** Shared field currently split at the phone seam. Online needs a single uniform full-world camera, local end nearest, with far-side context. Render the far side read-only and preserve the original legal input region. Never mount a second interactive Seat.

air-hockey, sushi-snatch, gobble-gators, cash-grab, shield-fleet, crab-volley, cracking-ice, splat-race, cheese-dash, table-tennis, blade-toss.

**F · 9** Sheet, hand or roster. Reserve an action strip first, reflow content into columns on short screens. Center bounded boards, keep actions pinned and scroll only overflowing lists. Private data always comes from the current seat.

dice-sheet, backgammon, dice-sheet-2, shut-the-box, poker, pair-flip, fleet-hunt, mystery-faces, animal-quiz.

## Shared changes

1. In online/Board.tsx and online/online.css measure the actual remaining safe rectangle. Fix bar heights, truncate names, reserve status width and keep the same board key through drops. Use one compact row for 3–5 players. Remove lobby padding, table minimum height, the old score row and the Air Hockey width deduction. Pass the measured inner box to both rendering and hit testing. Keep SeatZone upright for both players and pass the real seat to Seat. Never apply the local p2 rotation.
2. Give the online zone the neutral .duo-face flex column, stretch, centering and HUD variables from styles/layout.css and styles/hud.css. Apply safe insets once. Scope lobby header and paragraph rules outside the game. With flex, 13 collapsed SVGs recovered, including Cannon Duel’s second SVG. With the gap and side variables, Spot Kicks separated goals, action and waiting status. Avoid clipping the playing surface to accommodate hints.
3. Give the bars sole ownership of turn and any score they display. Remove outer table status duplication. Use an online presentation flag and explicit per-game data mapping. Hide only redundant parts of TurnPrompt and GameScore or their custom equivalents. Preserve check, forced board, instructions, lock, role, wind, resources and attempts. For embedded SVG totals such as the golf family, leave the live total in place until extracted and omit the duplicate in the bar. Never treat generic match wins as live points or server placeholder zeros as scores. Simultaneous games need no turn badge. Keep room totals in the menu.
4. Use the same theme tokens as each actual piece, including alternate seat markers. In the captured palette p1 generally reads coral/red and p2 blue, with no global inversion or upside-down p2 text seen. Chess armies, checkers, hand cuffs and paddles agree. Neutral cards, targets and scenery do not imply seat colour. Snakes uses protocol glyphs and colours. Poker uses names and chip rows. Neither card suits nor target colours identify a player. Keep identity independent of who moves first.
5. Give hints reserved space or fade them before play. Keep menu and dedicated controls at least 44px. A dense board can require snapping or a selection preview. Avoid shrinking an entire UI to make room. Put brief countdown digits over the center only while frozen. Pause and result use an absolutely positioned, height-limited, internally scrollable sheet over the stage, with a compact landscape variant. No shape has a guaranteed empty area. Keep the board mounted, inert under blocking overlays and visible around them. Never obscure a still-live table with a reconnect sheet.
6. Apply these rules online only. For D games derive both ends from authorized public state, inspect the view payload before changing projection and transform pointers through the same camera. A larger wrapper alone cannot restore omitted objects. Keep private waiting views limited to authorized information.

## Game inventory

T means turn, waiting, aiming, serve or holder text. S means score or competitive progress including health, counts and meters. A dash means neither seen. Timers, instructions and individual move costs alone are excluded. Poker and Snakes include their own status before the harness hid the outer status. Opponent Y means visible rival piece, actor, lane, hand row or marks. I means indirect information only, such as a score, status or progress. N means no rival depicted in the playfield, even if a counter exists. V means visibility changes with size. H indicates blocked play, missing context or unreachable controls, M a readability, reach or sizing issue, L routine integration. Shared includes the shape and HUD rules. Specific paths start at apps-games/two-player-shared/src/ and identify the first file to change.

| Game | Shape | Own text | Opponent | Observation and action | Fix | Severity |
|---|---|---|---|---|---|---|
| tic-tac-toe | G | T | Y | X/O fill short axis. Drop turn line | Shared | L |
| palm-slap | A | S | Y | Cuffs identify both hands. Keep Slap/Dodge and reaction timer | Shared | L |
| air-hockey | D | - | N | Only near half, puck disappears for one seat. Fit both goals and paddles, remap drag | Specific · games/73-air-hockey/frame.ts | H |
| bubble-nim | G | T | I | Shared bubbles. Keep remaining count | Shared | L |
| reversi | G | TS | Y | Keep disc counts once, near grid edges small | Shared | L |
| four-in-a-row | G | T | Y | Retain slide cue and drop arrows | Shared | L |
| super-tic-tac-toe | G | T | Y | Dense 9×9. Keep forced sub-board cue and full cell hits | Shared | M |
| mancala | A | T | Y | Wide pits float on tall phones. Use full width and expanded row hits, keep store counts | Shared | M |
| dots-and-boxes | G | TS | Y | Preserve edge selection and box counts | Shared | L |
| snow-fight | A | TS | Y | HP and throw strip meets hint in short views. Separate hint from scene | Shared | M |
| putt-shot | A | TS | I | Blank without flex. Preserve hole and attempt dots | Shared | H |
| cup-toss | P | TS | I | Small landscape cups. Keep ball index and swipe runway | Shared | M |
| bullseye-bow | G | TS | I | Blank without flex. Preserve wind and end | Shared | H |
| critter-stack | P | T | I | Falling piece and Drop fit. Keep preview | Shared | L |
| dart-board | G | TS | I | Blank without flex. Keep round and darts | Shared | H |
| cannon-duel | A | T | Y | Zero-height battlefield without flex. Keep angle, wind and Stop | Shared | H |
| flick-soccer | P | TS | Y | Narrow landscape pitch. Keep flick budget and margin for pulls | Shared | M |
| pool-8 | P | T | Y | Small landscape rack. Preserve ball groups and cue clearance | Shared | M |
| bamboo-slice | P | TS | Y | Blank without flex. Keep star and throw count | Shared | H |
| bag-toss | P | TS | I | Tiny landscape target. Use full height and wide gesture area | Shared | M |
| sling-puck | P | TS | Y | Blank without flex. Keep home counts and gap | Shared | H |
| mini-golf | P | TS | I | Blank without flex. Keep hole and attempt dots | Shared | H |
| ten-pin-bowling | P | TS | Y | Blank without flex. Preserve rival lane and frame history | Shared | H |
| carrom | G | TS | Y | Blank without flex. Keep queen and striker rail | Shared | H |
| wobble-stack | P | T | I | Drop stays reachable. Keep preview | Shared | L |
| power-kick-golf | A | TS | I | Blank without flex. Keep distance and attempts | Shared | H |
| rock-paper-scissors | C | - | I | Choices hidden, buttons low. Keep lock timer | Shared | L |
| spot-kicks | A | S | Y | Without HUD offsets the two labels overlap. Keep shoot/dive roles | Shared | M |
| hammer-strike | A | S | I | Gauge centered. Keep swing and strike cue | Shared | L |
| topping-memory | C | S | I | Ingredient row fits. Keep sequence phase | Shared | L |
| track-racers | A | S | Y | Oval fits. Retain speed and heat | Shared | L |
| flip-runner | P | S | I | Blank without flex. Keep speed | Shared | H |
| mole-pop | G | S | I | Holes fit. Colour is target identity | Shared | L |
| fish-dash | P | S | I | Thin landscape channel. Keep chaser gap | Shared | M |
| timber-tap | P | S | I | Tree centered. Maintain left/right hit halves | Shared | L |
| block-hop | P | S | I | Tower fits. Keep timer | Shared | L |
| cab-dash | P | S | I | Landscape zoom crops road ahead. Cap width against height | Shared | M |
| wheelie | A | S | I | Large gap below landscape pedals. Bound scene and pedals together | Shared | M |
| reel-race | P | S | I | Cast lane fits. Keep boat clear of hint | Shared | L |
| castle-smash | P | S | I | Gate and turret fit. Keep charge and clock | Shared | L |
| spike-flap | A | S | N | Hint covers bird at spawn. Move to edge outside flight path | Specific · games/82-spike-flap/SpikeSeat.tsx | M |
| flow-hoops | C | S | I | Small landscape tank. Keep pump buttons by thumbs | Shared | M |
| hoop-flap | A | S | I | Hoop and ball fit. Keep tap surface | Shared | L |
| road-dodge | P | S | I | Narrow landscape road. Clear hint from car | Shared | M |
| stampede | A | S | I | Both orientations fit. Maintain ground clearance | Shared | L |
| beat-match | C | S | I | Blank without flex. Pads sit low after fix | Shared | H |
| shape-snap | C | - | N | Tray fits. Preserve prompt | Shared | L |
| tri-match | C | S | N | Tiny landscape cards. Place Claim beside grid if short | Shared | M |
| common-symbol | C | S | N | Only one card visible. Show rival reference above or alongside local interactive card | Specific · games/13-common-symbol/CommonSeat.tsx | H |
| quick-shot | G | S | I | Crosshair field fits. Keep lock phase | Shared | L |
| knife-toss | G | S | I | Disc fits. Preserve knife stock | Shared | L |
| tug-of-war | P | S | Y | Ends invert correctly. Keep rope marker | Shared | L |
| sushi-snatch | D | S | N | Only near semicircle. Show full platter with local eligibility boundary and mapped taps | Specific · games/42-sushi-snatch/layout.ts | M |
| gem-snatch | C | - | N | Chest and hand separated. Preserve wait cue | Shared | L |
| bow-rush | G | S | I | Blank without flex. Keep aim space | Shared | H |
| quick-math | C | S | I | Third answer ends at x332 on 320. Remove 100px minimum and share available width | Specific · games/56-quick-math/quickMath.css | M |
| gobble-gators | D | S | N | Half pool and dead space. Fit both ends and restrict taps to own balls | Specific · games/70-gobble-gators/layout.ts | M |
| sumo-tap | G | S | Y | Both wrestlers visible. Keep tap cue | Shared | L |
| hot-potato | A | TS | I | Holder and meter convey action. Keep green window | Shared | L |
| cash-grab | D | S | I | Safe and shared strip only on short phones. Fit full money path, preserve local safe input | Specific · games/105-cash-grab/frame.ts | M |
| fruit-slash | A | S | I | Blade visible. Fruit not yet airborne | Shared | L |
| court-hop | A | T | Y | Court shallow on tall screens. Keep serve action and game pips | Shared | M |
| spinner-bowl | G | - | Y | Both spinners visible. Preserve rim | Shared | L |
| circuit-cars | P | S | Y | Track narrow in landscape. Keep position and lap | Shared | M |
| tank-duel | P | S | Y | Preserve side thumb zones around portrait arena | Shared | M |
| shield-fleet | D | S | I | Half sea, missing rival boat. Draw both hulls and entire shot path | Specific · games/41-shield-fleet/layout.ts | H |
| crab-volley | D | TS | I | Net borders empty space. Show both crabs and ball arc | Specific · games/46-crab-volley/frame.ts | H |
| cop-and-robber | P | S | Y | Tiny maze in landscape. Keep roles and timer | Shared | M |
| rocket-barrage | P | S | Y | Opposed turrets visible. Keep reticle | Shared | L |
| frog-flies | P | S | Y | Frogs touch edges. Reserve actor bleed | Shared | M |
| beetle-ball | P | - | Y | Both ends visible. Keep clock | Shared | L |
| crown-chase | P | S | Y | Both actors visible. Keep possession meters | Shared | L |
| rag-kick | P | - | Y | Sideways pitch intentional. Constrain width for landscape and keep labels upright | Shared | M |
| cracking-ice | D | S | I | Half ice only. Show whole floor, retain local stick below | Specific · games/63-cracking-ice/layout.ts | H |
| flip-wrestle | A | - | Y | Landscape cuts off heads. Cap scene width by available height | Shared | M |
| splat-race | D | - | V | Rival absent on short views. Fit all rows and both rollers at every aspect | Specific · games/76-splat-race/board.ts | H |
| cheese-dash | D | S | I | Missing far yard and mouse. Fit full yard and keep hold region | Specific · games/80-cheese-dash/frame.ts | H |
| spike-grid | G | S | Y | Both pawns visible. Preserve hazards | Shared | L |
| car-clash | A | S | Y | Hint hides arena, large gap below controls. Move Drive/Jump beside scene when short | Specific · games/98-car-clash/CarSeat.tsx | M |
| brick-rally | P | S | Y | Both paddles visible. Clear hint from baseline | Shared | L |
| table-tennis | D | TS | I | Half table and empty floor. Fit both rackets, net and ball path | Specific · games/102-table-tennis/frame.ts | H |
| bumper-arena | P | - | Y | Both disks visible. Keep shrink clock | Shared | L |
| pinball-duel | P | S | Y | Slim playfield. Keep flip zones outside bumpers | Shared | M |
| star-catcher | P | S | Y | Side labels clipped to fragments at 320. Move stars and labels into bars | Specific · games/107-star-catcher/StarSeat.tsx | M |
| mini-soccer | P | S | Y | Hint covers near goalkeeper. Reserve outside pitch | Shared | M |
| beach-ball | P | - | Y | Both swimmers visible. Keep clock | Shared | L |
| hoops-duel | P | TS | Y | Possession and basket rails matter. Clear text from court | Shared | M |
| blade-toss | D | S | V | Far shields absent except tall portrait. Show both ends and remap guard | Specific · games/113-blade-toss/frame.ts | H |
| ice-waddle | P | S | Y | Both skaters visible. Keep slide cue | Shared | L |
| wall-dash | G | T | Y | Small landscape board. Dock wall tools beside field | Shared | M |
| dice-sheet | F | TS | Y | Landscape category rows about 26px. Reflow into more columns with full targets | Specific · games/10-dice-sheet/DiceSheetSeat.tsx | M |
| backgammon | F | TS | Y | Landscape points stretch across screen, tall view top-heavy. Center bounded board plus roll strip | Shared | M |
| checkers | G | TS | Y | Local men nearest. Preserve piece count | Shared | L |
| dot-bloom | G | TS | Y | Cells fit. Keep selection guidance | Shared | L |
| chess | G | T | Y | Local army nearest. Keep check, captures and promotion | Shared | L |
| dice-sheet-2 | F | TS | Y | Short sheet also has dense rows. Use same responsive sheet | Specific · games/10-dice-sheet/DiceSheetSeat.tsx | M |
| shut-the-box | F | TS | Y | Tiles fit. Keep open sum and dice | Shared | L |
| poker | F | TS | Y | Landscape betting controls cut off. Put bets beside rows and pin actions | Specific · online/party/TableScreen.tsx | H |
| pair-flip | F | TS | Y | Tall rows spread apart. Bound grid height and keep pairs once | Shared | M |
| fleet-hunt | F | T | I | Waiting player gets Look away. Show own legal fleet or setup state with hidden enemy | Specific · games/96-fleet-hunt/FleetSeat.tsx | H |
| mystery-faces | F | T | I | Look away replaces board. Keep own permitted grid and move Confirm near thumb | Specific · games/2-mystery-faces/FacesSeat.tsx | H |
| animal-quiz | F | T | I | Look away and compressed landscape animals. Keep own grid, use more columns | Specific · games/97-animal-quiz/AnimalSeat.tsx | H |
| card-chase | G | T | Y | Small perimeter squares. Keep deck and card action | Shared | M |
| snakes-ladders | G | T | Y | Landscape Roll below stage. Put Roll and die beside board, scale jump labels | Specific · online/party/Board.tsx | H |

## Parallel batches

Land the shared online presentation contract first. The shared owner handles online/Board.tsx, online/online.css, layout/Hud.tsx and shared stage styles. The party batch alone owns online/party/TableScreen.tsx, online/party/Board.tsx, online/party/table.css and online/party/party.css including removal of outer status and lobby spacing. Each other batch owns the numbered game directories identified in its rows, including sibling renderers, geometry and tests. Keep shared protocol or core interface changes with a single integration owner if needed. Both score sheets use the same factory.

- **Rinks and projectiles** — air-hockey, shield-fleet, crab-volley, table-tennis, blade-toss.
- **Shared arenas** — cracking-ice, splat-race, cheese-dash.
- **Shared target games** — sushi-snatch, gobble-gators, cash-grab.
- **Prompt and action layouts** — common-symbol, quick-math, spike-flap, car-clash, star-catcher.
- **Private tables** — fleet-hunt, mystery-faces, animal-quiz.
- **Score sheets** — dice-sheet, dice-sheet-2.
- **Party views** — poker, snakes-ladders.

## Evidence and limits

Private production build from the shared checkout, observed HEAD 58728350e. The working tree may include concurrent changes. No app dist, worker, live room or port used. Playwright routed requests to the private bundle and exposed its compiled renderer, runner and party components in memory. The harness removed outer chrome, left 46px above and below and captured only the stage. Each sheet reads p1 then p2 at 320×568, 390×664, 390×844 and 844×390. Stage sizes were 320×476, 390×572, 390×752 and 844×298.

- From apps-games/two-player ran `bun run build:production --outDir "$PWD/../../node_modules/.cache/stage-assess/dist"` successfully. All further harness commands ran under node_modules/.cache/stage-assess. The first smoke run accidentally removed styles appended to the body and was discarded. Python PIL and montage were unavailable. Used installed Sharp.
- `node run.mjs 0 3` and `node run.mjs 3` captured the baseline. `node sheet.cjs` generated sheet0.jpg through sheet7.jpg. `node flex.mjs` tested flex, then `node flex.mjs 89` removed residual party padding. `node fs.cjs` generated the flex comparison. Earlier idle Spike Flap and Cracking Ice samples reached round end, so the final run used tick 10 for these.
- `node face.mjs`, `node face.cjs` and `node compact.cjs` succeeded. facesheet0.jpg through facesheet7.jpg and c0.jpg through c3.jpg show the proposed flex and HUD spacing with all 832 stage images under face/. The 102 Board games used real friend-mode views from the production runner, 50 ticks after countdown unless noted, up to five legal moves where available. Tables used the same game Seat with runner views, bypassing wire serialization. Poker and Snakes used their actual online components with synthetic public state and seat-specific sample cards.
- `node five.mjs` also sampled both seats of five-player Poker and Snakes with one 46px row. Poker needed 560px in 522px portrait and 602px in 344px landscape. Two-player Poker needed 434px in 298px landscape. Snakes needed 358px there. Compact the roster and place Roll beside the grid in landscape. Four markers sharing one square crowded the jump label.
- `node write.cjs` checks the inventory, paths, batches and image count. This is a layout assessment. No app tests or source edits. Did not verify live networking, real private payloads, gestures, physics over a full round, device reach, later deal/reveal states, rendered overlays, transitions, long names, alternate themes, motion-on behavior, safe areas, 430px, tablet, desktop, Capacitor or one-phone regressions. Visual colours are observations under the harness defaults, not exact theme-token validation.
