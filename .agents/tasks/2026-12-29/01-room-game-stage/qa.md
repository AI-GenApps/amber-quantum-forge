# Room QA, 29 December 2026

## First milestone

Tested on c6f778ba plus the Cash Grab changes below. Two isolated Chromium contexts used touchscreen taps and multi-touch drags against a production-mode build and one local Wrangler worker on port 18735. Pop appearance only. Each row covers both seats at 390×844, with captures at 320×568 and 844×390 too. A drop closed the indicated room socket with that browser offline for 3.1 seconds. Both boards stayed mounted and visible without a Ready panel or lobby in all four games. The tests observed the board and lobby DOM during recovery.

| Slug | Play and outcome | Drop and continuation | Verdict and remaining checks |
| --- | --- | --- | --- |
| chess | Tapped f3, e5, g4, Qh4# on the visible squares. Correct orientation, turns and winner. Both chose Play again and the first player changed. | Guest after e5. Continued to mate. | Fail on the 320×568 host result sheet. It hides the king and much of the last two ranks. Long games, captures and promotion pending. |
| common-symbol | Guest and host tapped matching symbols on their own cards. Played 12 deals to 10–2 and rematched at 0–0. Final nine deals at 320×568. | Host at 1–1. Guest scored next. | Pass for sampled deals. Measured circular tap regions on the acting card had at least 4 px clearance at 320. Landscape captured during countdown only. |
| air-hockey | Both dragged their paddles six times. Both local ends nearest, held state and paddle positions followed touches. | Guest after two drags. Four further drags each. | Partial. No goals, result or rematch checked. Recheck after the motion change. |
| cash-grab | Held and moved two touches per seat, lifted during outage, then tried fresh touches and coin drags. Before fix both seats retained stale touches and neither could bank. Guest also lost one of two simultaneous movements. | Reproduced on guest drop. Retested host and guest drops separately after fix. No stale touches, both new fingers tracked on each side. Both players banked coins with mirrored scores of 4–3 and 3–3 during the two runs. | Recovery and simultaneous motion passed after fix. Partial match only. Check banknote scoring, final result and rematch. Table accessible label still says Red or Blue. |

100 games have no real-room play yet. Three to five players, the full theme matrix, late-match readability and remaining checks above are pending. Stage fixture results do not count as real play. Evidence lives in node_modules/.cache/room-stage/qa/ including review.png, chess-result320-0.png, pre-fix cash-grab-* and post-fix host-cash-grab-* and guest-cash-grab-*.

## Verification

- Built from apps-games/two-player with `VITE_DUO_THEMES=true VITE_DUO_PARTY=true VITE_DUO_GAMES='*' node_modules/.bin/vite build --mode production --configLoader runner --outDir /tmp/duoqa-dist`. Ran `wrangler dev --local --env local --port 18735 --inspector-port 19735` from /tmp/duoqa using a local config copy pointed at the workspace worker source and temporary build.
- Ran `node /tmp/roomqa.mjs` for Chess and Common Symbol, then adapted the temporary harness for `node /tmp/roomqa.mjs air-hockey` and `node /tmp/roomqa.mjs cash-grab`. Ran `node /tmp/qa-cash.mjs cash-grab` before the fix, then `node /tmp/qa-after.mjs cash-grab` and `HOST=1 node /tmp/qa-after.mjs cash-grab`.
- `bun run test test/room-recovery.test.ts -t 'Cash Grab'` failed on all three new cases before the fix, passed after. `bun run test test/online test/room` passed 233 tests in 15 files.
- `E2E_PORT=14827 bun run e2e stage.spec.ts` passed both sizes. `bunx playwright test -c /tmp/duoqa-pw.cjs navigation.spec.ts -g 'Chess is isolated'` passed with 100,565 compressed JS bytes against the local worker.
- `bun run typecheck` passed in apps-games/two-player and apps-games/two-player-shared. Root `bun run check` passed with 80 warnings and 306 informational diagnostics, no fixes applied. Root `bun run knip:ci` and `git diff --check` passed.

## Combined batch follow-up

Later results below supersede the first milestone. Same local build flags, worker, touch contexts, viewport matrix and 3.1 second disconnect method. The real-room rows below had zero observed board losses or lobby swaps across the drop. The short and landscape checks are captures unless play is explicitly described. Both players used 390×844 for moves. Contact sheets review4-0.png through review4-4.png are in the evidence directory above. Partial means an incomplete match or a missing check, even where individual controls worked.

| Game | Play, result and recovery | Verdict |
|---|---|---|
| chess | Guest drop, Fool's Mate repeated. Both kings visible at 320×568 and result beside the board at 844×390. Rematched. | Fixed sheet. Long game still untested. |
| air-hockey | Host dropped after two goals. Both paddles dragged, alternating serves to 3–2, full lower goal visible at 320 and landscape, rematched. | Pass for result and recovery. No running round count in bars. |
| cash-grab | Guest banked a note with two fingers for 3. Host banked a coin then dropped. Continued with notes and coins, won 2–0, final bank 41–0. Both rematched at zero. | Pass. Fixed accessible seat label. |
| shape-snap | Both tapped matching or absent shapes, saw locks and cards, host dropped after two attempts. Played to Sun 2–0. | Partial. Harness waited for another tap after the last card, no rematch. |
| super-tic-tac-toe | 50 placement taps on the board through forced boards to Star win, rematched. Host drop after two. | Pass. |
| bullseye-bow | Both aimed and released, 12 drag attempts, 24–20 in end two. Guest drop. | Partial. |
| dart-board | Both pulled and released, 271 and 267 remaining. Guest drop. | Partial. |
| flick-soccer | Pulled discs from the pitch on both devices, switched turns after guest drop. Still 0–0. | Partial. Did not confirm every flick registered. |
| tic-tac-toe | 25 cell taps, five round wins alternating to Sun 3–2. Guest drop after two moves. Both rematched. | Pass. |
| rock-paper-scissors | Rock against scissors for three throws. Host disconnected after two, Sun 3–0 and both rematched. | Pass. |
| shield-fleet | Both slid shields 12 times, blocks reached 2 each. Guest drop. | Partial. |
| checkers | 45 moves including forced jumps and captures, Star won with eight pieces, both rematched. Host drop. | Pass. First harness stalled on an already selected jumping piece. |
| rocket-barrage | Both tapped to fire repeatedly, hit count 1–0. Guest drop. | Partial. |
| crown-chase | Both steered, Sun held crown 3 seconds. Guest drop. | Partial. |
| timber-tap | Both chopped alternating sides, 11 vs 12 segments. Guest drop. | Partial. |
| block-hop | Both tapped 12 times to drop blocks, four points each. Guest drop. | Partial. |
| cab-dash | 12 horizontal swipes per player, lane and speed changes. Guest drop. | Partial. |
| wheelie | Both held throttle, guest drop, Sun 2–0. Harness waited for another round at result. | Partial. Rematch missing. |
| splat-race | Both dragged to paint, 9% vs 10%. Guest drop. | Partial. |
| cheese-dash | Both held and released the run pad repeatedly. Guest drop, no cheese collected. | Partial. |
| dots-and-boxes | 60 edges including extra turns, guest won 15 boxes to 10. Host drop. Both rematched. | Pass. |
| spike-grid | Both swiped to hop, reached four waves and a spike hit after guest drop. | Partial. |
| shut-the-box | Both rolled and shut exact sums, host drop during selection. Sun won 42 vs 48, both rematched. | Pass. Earlier harness selected tiles without making the sum. |
| car-clash | Both tapped drive and jump/flip, guest scored two hits. Guest drop. | Partial. |
| table-tennis | Both dragged rackets and saw a point. Guest drop. | Partial. |
| star-catcher | Both steered repeatedly, zero stars collected. Guest drop. | Partial. |
| beach-ball | Both dragged to swim, 27s left, no goals. Guest drop. | Partial. |
| poker | Two seats called and checked through the river, guest folded. Guest drop after two actions. Sun won 40, both voted Play again and started next hand. | Pass for two players. |

## Other tester reports and retests

Reports below are snapshots from separate local copies at c6f778ba. They use 390×844 gameplay and 320×568 and 844×390 captures. The following retests supersede the corresponding original failures.

- Fixed card-chase. Reproduced “You base” on both devices. Both stage fixture sizes now assert “Your base”.
- Fixed mystery-faces. New touch regression failed with “Sun found You's face!” and passed with “Sun found your face!” after the online-only wording fix.
- Fixed track-racers. Reproduced both cars accelerating unattended to 300 after lifting during a host drop. After cancelling frozen gestures both coasted to zero and new throttle presses and releases worked.
- Fixed the accessible board descriptions for cash-grab, flick-soccer, splat-race, spike-grid, car-clash, table-tennis, star-catcher, beach-ball, crown-chase, cheese-dash and wheelie. Confirmed hardcoded colours in the rendered labels. Both seat fixtures now check the descriptions at both sizes.
- Open pinball-duel. Rechecked two simultaneous flipper holds per phone against the updated build. A guest outage still left held flags on the guest side after lifting during recovery. Do not treat general gesture cancellation as sufficient to release every game's simulation inputs.
- Next batch should also retest the other stick reports below against this build. The separate testers ran the prior code.

### Independent tester snapshots

#### Group 1

- four-in-a-row — pass. Real alternating center and adjacent column taps to vertical Sun win. Guest drop after two moves, zero losses, both continued. Sizes clear. Repeated through all three rounds to 2–1 Sun win and rematch.
- wall-dash — pass. Alternated 10 forward steps including jump to Star win, Play again on both started new game. Host drop after first pair, board stayed, moves resumed. Both sizes fit.
- dice-sheet — pass. All 26 turns, roll, select first open row, score. Sun won, both voted Play again. Guest drop after 2 turns, no board loss, continued to finish. Both layouts fit.
- dice-sheet-2 — pass. All 22 roll/row/score turns, result and rematch. Host drop after 2 turns, both boards stayed and scoring continued. Fits both sizes.
- card-chase — fail (cosmetic, twice). Open board as either player. Below the three home pawns the label reads “You base” instead of “Your base”, also after the first two draws. apps-games/two-player-shared/src/games/1-card-chase/ChaseBoard.tsx:191. /tmp/qa1/shots/card-chase-390-0.png and card-chase-320-1.png. Played 58 draws (31 and 27), including pawn moves, stopped before result. Guest disconnected after opening draws, neither board lost. Both sizes fit.
- mancala — fail (wrong accessibility label, misleading score). Both players repeatedly tapped rightmost nonempty near pit through 20 moves, extra turns and 24–24 draw. Host dropped after move 3, both boards stayed mounted, rematch worked. Sizes fit. Two games showed “Draw 0–0” under the two 24 stores. online/names.ts:23 counts rounds. Expect 24–24 or just Draw in a single-round game. /tmp/qa1/shots/mancala-{result,repeat}-0.png. Inspect tray on both seats, accessible names use Red/Blue instead of You. 58-mancala/MancalaBoard.tsx:38 and /tmp/qa1/shots/mancala-labels.txt.
- critter-stack — fail (cosmetic, twice). 11 alternating drags and DROP presses over successive towers, host drop during second settle, neither board lost, both continued. No final sheet reached. Guest “Waiting” covers part of hovering piece at 320 (see /tmp/qa1/shots/critter-stack-320-1.png), also host when waiting behind a four-piece tower at 390 (critter-stack-result-0.png). Expected an unobstructed view, with Their turn in the bar. 19-critter-stack/StackSeat.tsx:172–175.
- wobble-stack — fail (cosmetic, same shared overlay reproduced across both games). Start as guest at 320, wait on host's first turn. “Waiting” covers the bottom half of the piece, expected unobstructed view. /tmp/qa1/shots/wobble-stack-320-1.png, same location 19-critter-stack/StackSeat.tsx:172–175. Both dragged and dropped through multiple towers, guest disconnected during settle, neither board lost, both played after. Final sheet not reached.
- topping-memory — pass. Tapped ingredients from demo on host, guest repeated first tile, rang both bells through three rounds to Sun 3–0. Host offline with one topping on each pizza, both stayed visible and resumed with the correct placed counts. Rematch started. Layout fit both sizes.
- spot-kicks — fail (wrong score presentation). Eight penalties to 0–0 with opposite swipes (mirrored saves), swapped roles and score matched. Guest drop during kick 1, no board loss, both continued. Sizes clear. Repeated with angled swipes to kick 14, Sun won 5–4 on bars, sheet says 1–0 or 0–1 (rounds). Expect game points or omit score. Rematch worked. online/names.ts:23, /tmp/qa1/shots/spot-kicks-repeat-{0,1}.png.
- court-hop — fail (wrong score presentation, same as Mancala). Served and jumped on both, 3–0 Sun, serve prompts agreed. Host drop mid-rally, no board loss, both continued. Sizes clear. Repeated with frequent host jumps and sparse guest jumps to 5–0. Both saw 5 filled host pips but sheet says 1–0 or 0–1 (rounds). Expect 5–0 or omit score. Rematch worked. online/names.ts:23, /tmp/qa1/shots/court-hop-repeat-{0,1}.png.
- palm-slap — fail (wrong score presentation). Slap/dodge, miss, flinch, role swaps, 2–2. Guest dropped during first miss, no loss, both played after. Sizes clear. Repeated tapping attacker only to Sun 5–4, both bars correct but sheet says 1–0 or 0–1 (rounds). Expect game points or omit score. Rematch worked. online/names.ts:23, /tmp/qa1/shots/palm-slap-repeat-{0,1}.png.
- flip-wrestle — fail (wrong accessibility label). Hop/landing on both sides, host drop, both boards stayed and hops resumed. Layout clear, partial match. Inspect mat accessible name on each seat before and after hopping. “Mat seen by Red/Blue” should say You or player name. Repeated on both seats. 66-flip-wrestle/FlipSeat.tsx:97. /tmp/qa1/shots/flip-wrestle-labels.txt and flip-wrestle-390-0.png.
- gobble-gators — partial. Tapped near-half balls for 4–2 before guest disconnect, 20–14 after. No board loss. Full mirrored pool, small balls in landscape with upright hint. No result.
- sushi-snatch — partial. Tapped near dishes for gains and penalties, 1–0 at host drop, both boards stayed mounted, final observed 2–6. Whole platter visible on both. No result.
- flow-hoops — partial. Alternated left and right pump buttons on both, 0–0 at guest drop, both retained tank, advanced to 1–1 of 15 after. Small landscape tank but clear accessible pumps. No result.
- reel-race — partial. Both cast, host dropped during cast, neither board lost. Both cast and reeled after return to 1–1. Both sizes fit. No result.
- rag-kick — fail (wrong accessibility label). Hop forward/back taps on both, guest drop with no board loss, both played after. Sideways playfield fits, no match result. Inspect pitch accessible name on both before and after hopping. “Rag Kick pitch seen by Red/Blue” should use You or name. 62-rag-kick/RagSeat.tsx:95, /tmp/qa1/shots/rag-kick-labels.txt and rag-kick-390-0.png.
- stampede — fail (wrong accessibility label). Both jumped one obstacle, host drop, both boards stayed mounted, saw next round countdown and jumps worked. Did not isolate exact transition to next round. Sizes fit. Inspect lane accessible name on both before and after jump. “Red’s lane” and “Blue’s lane” should say Your lane. 93-stampede/StampedeSeat.tsx:77 and frame.ts:60, /tmp/qa1/shots/stampede-labels.txt and stampede-first-0.png.
- fish-dash — fail (wrong accessibility label). Held simultaneous steers to 17.3 vs 15.2m, released during guest outage, neither board lost. Saw new round countdown after return, dragged again to 20.4 vs 18.5m. Exact transition not isolated. Sizes fit with narrow landscape lane. Read lane accessible name on both before and after steering. Coral/Blue instead of You. 54-fish-dash/FishSeat.tsx:92 and frame.ts:64, /tmp/qa1/shots/fish-dash-labels.txt and fish-dash-first-0.png.
- bow-rush — partial. Both loaded bows, released during host drop. No board loss, both reset to Slide, hold, lift, subsequent simultaneous drags fired to 4–5. Both sizes fit. No final result.
- spinner-bowl — fail (wrong accessibility label). Held simultaneous steers, released during guest outage, neither board lost. Steered both again, Sun over rim, new round. Both sizes fit. Inspect bowl accessible name before and after steering. Red/Blue instead of You. 29-spinner-bowl/SpinnerSeat.tsx:121, /tmp/qa1/shots/spinner-bowl-labels.txt and spinner-bowl-first-0.png.
- crab-volley — partial. Both crabs visible, near owner, served/dragged simultaneously at net, released during host drop with no board loss, moved again through 2–4. Scores and serve cues match, both sizes fit. No final result.
- mini-soccer — fail (wrong accessibility label). Both held sticks, bumped ball, released during guest outage. Boards retained, both steered again until 1:14 left, 0–0. Both sizes fit. Inspect pitch accessible name on both before and after steering. Red/Blue instead of You. 108-mini-soccer/SoccerSeat.tsx:109, /tmp/qa1/shots/mini-soccer-labels.txt and mini-soccer-first-0.png.
- hoops-duel — fail (wrong accessibility label, cosmetic visible text). Simultaneous steering and shot, released during host outage, both boards stayed mounted, dragged again to 135s, no basket. At both sizes and on both seats read bottom pips and court accessible name. “You baskets” should be “Your baskets”, Red/Blue should be You. 112-hoops-duel/HoopsSeat.tsx:81,125, /tmp/qa1/shots/hoops-duel-{320-0.png,844-1.png,labels.txt}.

#### Group 2

- **mystery-faces** fail · cosmetic confirmed twice. As host guess guest B1 correctly. Guest reads “Sun found You’s face!” instead of “Sun found your face!” See apps-games/two-player-shared/src/games/2-mystery-faces/FacesSeat.tsx:31 and /tmp/qa2/pics/mystery-faces-{result,repeat}-1.png. · A1/B1 secret picks, guest drop between picks, correct B1 guess, result and rematch. Both grids stayed mounted.
- **tri-match** pass · 6–2 · Claim then tapped valid sets on both screens. Guest drop, both boards mounted. Result and rematch.
- **cup-toss** fail · stale rematch hint and duplicate turn cue, drew with 2 cups left each · 33 upward flick attempts per seat. Guest drop after third gesture, both boards stayed mounted and play resumed. Result and rematch.
- **quick-shot** pass · both locked and fired through 3–4. Guest drop, both boards mounted, aim retained and scoring resumed. Repeated to 10–1, result and rematch.
- **cannon-duel** fail · cosmetic below. Both players locked angle and power with Stop, observed flight and misses. Guest disconnected during aiming. No board loss, both fired again. Stopped after 53 input sequences without a match result.
- **knife-toss** partial · both launched knives, saw score gains and collision penalties, stopped at 13–0. Host drop, both boards mounted. Stopped during play.
- **pair-flip** pass · 4–6 · memorised visible cards, both seats, host drop after 3 flips, result and rematch.
- **circuit-cars** fail · cosmetic accessibility finding below · both steered and braked, held during loss, lifted offline. Guest drop, both boards mounted. Stopped during play.
- **mole-pop** pass · both tapped their moles. 18–2 first run, 30–1 and rematch on repeat. Host drop both runs, boards stayed mounted and scores advanced afterward.
- **gem-snatch** pass · 5–0 · guest early tap then host tapped on lid opening. Host drop, both boards mounted. Result and rematch.
- **frog-flies** pass · simultaneous frog drags and tongue taps, lifted offline and played to 7–4. Guest drop, both boards mounted. Repeated to 8–10, result and rematch.
- **bubble-nim** pass · six full-row drags. Guest drop at 18 left, boards retained and resumed through round win and next round. Repeated to match sheet and rematch.
- **hammer-strike** pass · 162–91 · both struck the gauge. Guest drop, both boards mounted. Result and rematch.
- **cracking-ice** pass · repeated during play after first drop in countdown, no board loss · both held during live play, host dropped, lifted while offline, then both moved after resume. Full match and rematch.
- **snakes-ladders** pass · 29 rolls to Star square 100, guest drop after 3 rolls, no mount losses. Both voted Play again, host Start game on board overlay.
- **sumo-tap** pass · simultaneous taps then host burst. Host drop, both boards mounted. Result and rematch.
- **castle-smash** fail · cosmetic below, Star won 15–14 · both held cannon, lifted offline, charged and released. Host drop, both boards mounted. Result and rematch.
- **spike-flap** pass · repeated after first drop between rounds. Both boards stayed mounted · both flapped, guest dropped midair, resumed, round wins, result and rematch
- **carrom** partial · 31 pull gestures through strike 30, queen returned, 4 and 5 left. Host dropped on third shot, both boards stayed mounted and both players potted afterward. No result or rematch checked.
- **reversi** pass · 19–45, all 60 placements · full game using legal dots, host dropped after first move. Result and rematch reached.
- **fleet-hunt** pass · Star sank 4 of 4 · both Random, Ready, aimed and fired using coordinates from each visible setup. Host drop after third shot, result and rematch.
- **power-kick-golf** fail · cosmetic below, reached hole 5 of 5 · 13 charged kicks each. Host drop during third flight, both boards stayed mounted and play resumed. Stopped during play.
- **bumper-arena** fail · cosmetic accessibility finding below · both drove, lifted offline. Host drop, both boards mounted. Result and rematch.
- **beat-match** pass · 100–66 · both tapped pads as notes arrived. Guest drop, both boards mounted. Result and rematch.
- **blade-toss** fail · cosmetic accessibility finding below · both held guards, lifted offline, then swiped up. Guest drop, both boards mounted. Result and rematch.
- Castle Smash cosmetic confirmed in two games. Start a round and rotate before touching the board. See also /tmp/qa2/pics/castle-smash-aria1-0.png. At 844×390 the “Hold to charge” pill covers cannon wheels and wall. Expected clear cannon. /tmp/qa2/pics/castle-smash-844-{0,1}.png. See apps-games/two-player-shared/src/games/78-castle-smash/CastleSeat.tsx:71,170 and styles/hud.css:29. The clock takes the band reserved for hints.
- Blade Toss result repeats winner above field and in sheet. See /tmp/qa2/pics/blade-toss-result-0.png and games/113-blade-toss/status.ts:13–14. Confirmed twice, also /tmp/qa2/pics/blade-toss-repeat-0.png. Cosmetic. Swipe upward until 6–0. Expect one result, actual “You win” at top plus “You win! 1–0” in sheet.
- **Accessibility only, cosmetic** · circuit-cars, bumper-arena and blade-toss. Open each room board and inspect its image name at 390×844, then repeat at 320×568. Both sizes announce “seen by Red” or “seen by Blue” instead of “your view” or the player name. Visible bars correctly read You and Star/Sun. See apps-games/two-player-shared/src/games/{39-circuit-cars/CarSeat.tsx:95,104-bumper-arena/BumperSeat.tsx:100,113-blade-toss/BladeSeat.tsx:141}. Evidence /tmp/qa2/pics/<slug>-aria{0,1}-{0,1}.txt and matching PNGs. Verified DOM accessible names, no physical screen reader.
- Power Kick Golf · cosmetic repeated on both turns. Hold and release a kick then look at the waiting seat during flight. Top bar says “Their turn” while bottom repeats “Sun’s shot” / “Star’s shot”. Expect one turn indicator plus flight status like the shooter's “Ball in flight”. See /tmp/qa2/pics/power-kick-golf-play0-1.png and power-kick-golf-play1-0.png. Likely apps-games/two-player-shared/src/games/8-putt-shot/status.ts:47 and PuttSeat.tsx:133.
- Cup Toss · cosmetic. Watch the waiting screen before the first throw and again when rival gets the ball back. “Their turn” appears in the bar together with “Sun is throwing” even before a swipe. Expect one turn indicator, retain ball/flight instructions. /tmp/qa2/pics/cup-toss-844-1.png and cup-toss-play12-1.png. See apps-games/two-player-shared/src/games/11-cup-toss/CupSeat.tsx:49,250.
- Cup Toss · **wrong, confirmed on two rematches**. Mid-match, tap the ball without swiping to trigger retry feedback, continue valid throws to a result, both vote Rematch, wait without touching. Guest's opening turn after Rematch says “Swipe up, longer and quicker” before any new input instead of “Ball 1 of 2”. An earlier invalid swipe sets hintAt and view.tick resets for the rematch. Check apps-games/two-player-shared/src/games/11-cup-toss/CupSeat.tsx:84,144 and /tmp/qa2/pics/cup-toss-{original-again,again,later}-1.png. Still visible 2 s later.
- Cannon Duel · cosmetic. Before the first shot and again after the turn passes, the waiting player sees “Their turn”, “Sun/Star is aiming”, and “wait for your turn” on Stop. Expect a single turn indication in the bar. See /tmp/qa2/pics/cannon-duel-390-1.png and cannon-duel-play2-0.png, apps-games/two-player-shared/src/games/25-cannon-duel/CannonSeat.tsx:41,121.
- Ran `mkdir /tmp/qa2 && git archive c6f778ba | tar -x -C /tmp/qa2 && cd /tmp/qa2 && bun install --frozen-lockfile` from the specified checkout. Install succeeded. No changes in the source checkout.
- In the copy's apps-games/two-player ran `VITE_DUO_THEMES=true VITE_DUO_PARTY=true VITE_DUO_GAMES='*' node_modules/.bin/vite build --mode production --configLoader runner --outDir /tmp/qa2/dist` successfully. In /tmp/qa2 ran `apps/duo-worker/node_modules/.bin/wrangler dev --local --env local --port 18742 --inspector-port 19742 --persist-to /tmp/qa2/state` with local config paths. Stopped with Ctrl+C. No staging or production use.
- Ran `node run.mjs >out 2>&1` from /tmp/qa2 with queued per-game inputs. One local room in two isolated mobile Chromium contexts. Visible taps and CDP touchscreen gestures at 390×844, inspected captures for both seats at 320×568 and 844×390. Logs in /tmp/qa2/out, worker.log and build.log. The browser process exited cleanly.
- Harness failures resolved during testing. The initial 7 s wait expired during Bubble Nim's reconnect countdown, and a subsequent direct Choose another game tap timed out until the menu was opened. Snakes requires host Start game after both Ready votes, including rematch. Corrected the sequence and checked play. The first Cracking Ice and Spike Flap drops landed between rounds, so both were repeated during active play. A Cup Toss replay stopped before the result and was repeated to completion.

#### Group 3

- snow-fight — FAIL, wrong. In normal play 21 alternating pull shots, guest drop after 2, both continued. Reproduced twice with opposite seats. Pull (220,470)→(142,543) to 43°/68%, keep finger down. Disconnect the OTHER browser for 3.1s, reconnect and keep holding through countdown. Expected frozen aim or safe cancellation. Shot fires before lift, consuming the turn. Both boards stayed. online/match.ts:101–104 → online/motion.ts:49–61 sends release, which fires in two-player-core/src/games/3-snow-fight/rules.ts:54–59. /tmp/qa3/captures/snow-fight-{aim0,frozen0,stillHeld0}-0.png and snow-fight-{aim1,frozen1,stillHeld1}-1.png. Separate full match with stronger host throws reached 100–0 HP and host win 2–0, both rematched.
- putt-shot — FAIL, wrong. 24 shots over 4 holes to 16–16, guest dropped after shot 2 and both continued. Reproduced twice with opposite seats. Drag ball (29,434)→(5,477), keep finger down. Disconnect the OTHER browser for 3.1s, reconnect and keep holding through countdown. Expected frozen aim or safe cancellation. Shot fires before lift, consuming the turn. Both boards stayed. online/match.ts:101–104 → online/motion.ts:49–61 sends release, which fires in two-player-core/src/games/8-putt-shot/rules.ts:126–138. /tmp/qa3/captures/putt-shot-{aim0,frozen0,stillHeld0}-0.png and putt-shot-{aim1,frozen1,stillHeld1}-1.png. No match result in this run.
- track-racers — FAIL, wrong, reproduced twice. Hold both throttles 0.6s at (195,550), take host offline, release both 1.3s into outage. Boards stay mounted and resume, but both cars accelerate unattended instead of braking. Second run speeds rose 80/95 → 192.5/207.5 → 300/300 and both hints still say Easy in the bends. New down/up restored Hold to race. Likely apps-games/two-player-shared/src/games/17-track-racers/RacerSeat.tsx:44–48,79–81 (OFF lost during freeze). /tmp/qa3/captures/track-racers-{drop,idle,idle2,lift}-0.png and -1.png. Did not finish race.
- pool-8 — FAIL, wrong. Eight ordinary shots including break and replacement after scratches. Guest dropped during second roll and both continued. Reproduced twice with opposite seats. Drag cue ball down 106 px on break or second shot, keep finger down. Disconnect the OTHER browser for 3.1s, reconnect and keep holding through countdown. Expected frozen aim or safe cancellation. Shot fires before lift, consuming the turn. Both boards stayed. online/match.ts:101–104 → online/motion.ts:49–61 sends release, which fires in two-player-core/src/games/36-pool-8/rules.ts:97–106. /tmp/qa3/captures/pool-8-{aim0,frozen0,stillHeld0}-0.png and pool-8-{aim1,frozen1,stillHeld1}-1.png. No match result in this run.
- tank-duel — FAIL, cosmetic, reproduced guest then host drop. On each screen simultaneously drag drive (81,636)→(116,563) and aim (300,634)→(276,555), hold through drop, release all 1.3s into outage. Boards stay. Both sets of sticks still drawn deflected after countdown instead of neutral, both report held=true. Fresh drag/release clears. No claim of continuous movement (rocks blocked travel). Likely 40-tank-duel/sticks.ts:50–58 and TankSeat.tsx:77,138–145. /tmp/qa3/captures/tank-duel-{idle,idle2,off}-0.png and -1.png. Did not finish.
- cop-and-robber — FAIL, cosmetic, reproduced host and guest drops. On both phones drag (182,636)→(258,565), disconnect, lift during outage. Boards stay. Both floating sticks remain drawn deflected on recovery despite no touch. Actors stop, fresh opposite drags move them and clear sticks on release. Expected neutral hidden sticks. 48-cop-and-robber/ChaseSeat.tsx:62–71,134 and stick.ts:30–35. /tmp/qa3/captures/cop-and-robber-{idle,idle2,off}-0.png and -1.png. First leg only. Both roles spawn top left in leg 1 (no permanent goal end), controls map correctly.
- beetle-ball — FAIL, cosmetic, twice. Both drag (182,636)→(258,565), guest then host outage, lift during each. Both boards stay. Beetles stop but centred touch circles and Push the ball home remain with no touch. Expect hidden stick and Press and drag to steer as seen after fresh reverse drags and release. 52-beetle-ball/BeetleSeat.tsx:40,121–128 and sink.ts:35–40. /tmp/qa3/captures/beetle-ball-{idle,idle2,off}-0.png and -1.png. Played first round only.
- dot-bloom — FAIL, wrong orientation per own-side requirement. Both seats tapped 80 visible cells total, including cascades. Host dropped before move 4, guest moved offline from host, both boards stayed and caught up. Host won 15–5 cells, both played again with guest first. In opening and rematch, guest sees own blue seed on row 2 from top, exactly host’s layout. Expected own seed nearest on row 4, with matching hit mapping. Input works where drawn. 64-dot-bloom/geometry.ts:38–48, DotBloomSeat.tsx:30,94–103. /tmp/qa3/captures/dot-bloom-{390,again}-1.png. Verify if intentional fixed orientation for abstract board.
- sling-puck — FAIL, wrong. 14 ordinary flicks, crossings changed home counts. Host dropped after two and both continued. Reproduced twice with opposite seats. Drag a home puck down ~89px until Let go to flick, keep finger down. Disconnect the OTHER browser for 3.1s, reconnect and keep holding through countdown. Expected frozen aim or safe cancellation. Shot fires before lift, consuming the turn. Both boards stayed. online/match.ts:101–104 → online/motion.ts:49–61 sends release, which fires in two-player-core/src/games/68-sling-puck/rules.ts:121–122. /tmp/qa3/captures/sling-puck-{aim0,frozen0,stillHeld0}-0.png and sling-puck-{aim1,frozen1,stillHeld1}-1.png. No match result in this run.
- mini-golf — FAIL, wrong. 24 shots through two tied holes to start of third. Host dropped after shot 2 and both continued. Reproduced twice with opposite seats. Drag ball (195,521)→(205,591), keep finger down. Disconnect the OTHER browser for 3.1s, reconnect and keep holding through countdown. Expected frozen aim or safe cancellation. Shot fires before lift, consuming the turn. Both boards stayed. online/match.ts:101–104 → online/motion.ts:49–61 sends release, which fires in two-player-core/src/games/8-putt-shot/rules.ts:126–138. /tmp/qa3/captures/mini-golf-{aim0,frozen0,stillHeld0}-0.png and mini-golf-{aim1,frozen1,stillHeld1}-1.png. No match result in this run.
- animal-quiz — FAIL, cosmetic, reproduced both seats. Pick Wolf and Bear, confirm each, Ask → Is it a mammal? on both turns. Dark answer, question, remaining count and secret badge name nearly invisible on navy instead of readable. /tmp/qa3/captures/animal-quiz-answer0-0.png and animal-quiz-answer1-1.png. 97-animal-quiz/animalQuiz.css:2,6,34–44. Guest dropped after first answer. Host tapped Done during outage, both boards stayed and guest caught up. Host guessed Bear correctly, both saw correct reveal and played again.
- brick-rally — FAIL, wrong (shared accessibility issue below). Partial match. Simultaneous paddle drags, guest then host outage while held. Both boards stayed, releases cleared on both (held=false), fresh left drags moved each from x66.15 to 27.18 with reflected rival x72.82. Saw 3–3. No result or rematch. First attempt hit a harness selector conflict, corrected to target room section.
- pinball-duel — FAIL, wrong, reproduced with host then guest offline. Both players hold left and right flippers together (81,636 and 300,634), lift all fingers 1.3s into outage. Boards stay. All four flippers remain raised after restart with no fingers down. Expect released. Fresh press/lift lowers them. See /tmp/qa3/captures/pinball-duel-{idle,idle2,off}-0.png and -1.png. Likely 106-pinball-duel/flip.ts:33–38,52–53 and PinballSeat.tsx:72. Result not exercised.
- ice-waddle — FAIL, cosmetic, twice. Both drag (182,636)→(258,565), disconnect host then guest, lift during each outage. Both boards stay. Skaters slide as expected but both joystick circles stay on screen without fingers. Fresh opposite drags move correctly, release removes circles. Saw fish scored by both. 115-ice-waddle/IceSeat.tsx:64,159–166 and stick.ts:34. /tmp/qa3/captures/ice-waddle-{idle,idle2,off}-0.png and -1.png. Did not reach 30.
- hoop-flap — PARTIAL. Both flapped three times, host disconnected, boards stayed, 18 further taps each lifted both balls. No baskets, result or rematch verified.
- flip-runner — PASS. Both flipped right, guest dropped, boards stayed, both flipped left on recovery. Continued host flips until guest won 3–0. Both rematched. Runner is small in landscape, whole stage accepts taps and rotation hint visible.
- backgammon — PASS. 155 roll/move actions including doubles, hits, bar entry and bearing off. Host disconnected after opening turn, guest rolled while host away. Both boards stayed and dice state caught up on return (own dice shown to roller). Host bore off 15, both played again with guest first. Compact landscape points, all gameplay at 390.
- tug-of-war — PASS. Both tapped 3 times, guest dropped, host continued to 3–0 and both rematched. Original observer contaminated by an earlier timeout. Clean repeat confirmed no board loss, both continued from 3 taps each to 6.
- bamboo-slice — PASS. Host outage after two swipes, both boards stayed and continued for 20 throws in initial run. Second match host swept angles from left to right, guest threw straight. Host cut all seven with six remaining at home. Correct result and both rematched with guest aiming first.
- quick-math — PASS. Both tapped correct answers, host dropped at 1–1, both boards stayed, continued to 10–2 and both rematched at 0–0. All three choices fit at both sizes. Sheet reports round wins 1–0 while points remain in bars.
- bag-toss — PASS. 24 alternating swipes, straight for host, angled for guest. Guest disconnected after two, boards stayed and both continued. Three rounds gave host 4–0, 7–0, 11–0. Correct winner and both rematched at 0–0 with guest throwing first.
- ten-pin-bowling — PASS. Swiped up from ball (195,553), host disconnected after two rolls. Boards stayed, guest rolled next. 32–32 after four frames and played into third roll-off. New full match with offset guest rolls at x175 gave guest 36–32 and both rematched at zero. Initial swipes from y720 were outside stage, excluded.
- hot-potato — PASS sampled play. Tapped green window on both seats, guest dropped mid-flight at 2–1 passes. Both boards stayed and continued to 3–3 passes. First 45s harness wait expired. Separate no-input timeout match reached guest win 3–2 and both rematched.
- road-dodge — PASS. Both steered to opposite lanes, host drop with no board loss, both returned to centre and crashed together. More swerves in later rounds, guest won 3–0 and both rematched. Smaller captures at first-round dead heat.
- fruit-slash — PASS. Both sliced fruit, guest disconnected at 1–1, both boards stayed and host reached 10–1. First harness waited for another fruit during result. Second full run host won 10–0, both saw correct winner and rematched at 0–0.
- Can't play — 0.
- Wrong — 14. Five premature shots during recovery, two stuck controls (throttle and flippers), six colour-based SVG accessible names, one guest orientation mismatch against the stated own-side rule (Dot Bloom, fixed layout may be intentional).
- Cosmetic — 5. Four stale joystick displays and one low-contrast answer/secret display.

## Combined verification

- Used the first milestone build and worker commands, then ran `node /tmp/rounds.mjs cash-grab`, `node /tmp/rounds.mjs air-hockey`, `node /tmp/chess4.mjs chess`, `node /tmp/play4.mjs tic-tac-toe rock-paper-scissors shape-snap`, `node /tmp/play4.mjs dots-and-boxes super-tic-tac-toe`, `node /tmp/play4.mjs checkers shut-the-box poker`, `node /tmp/board4.mjs checkers shut-the-box`, and `node /tmp/shut4.mjs shut-the-box`. Harness timeouts are described in the rows above.
- Ran `node /tmp/rt.mjs` with each of the groups `bullseye-bow dart-board flick-soccer`, `shield-fleet rocket-barrage crown-chase timber-tap`, `block-hop cab-dash wheelie splat-race cheese-dash` and `spike-grid car-clash table-tennis star-catcher beach-ball`. Ran `node /tmp/card4.mjs card-chase`, `node /tmp/track4.mjs track-racers`, `node /tmp/pin4.mjs pinball-duel` and `node /tmp/pin4g.mjs pinball-duel`.
- In apps-games/two-player, `bun run test test/online test/room test/seat-zone ../two-player-shared/src/games/{1-card-chase,2-mystery-faces,27-flick-soccer,53-crown-chase,69-wheelie,76-splat-race,80-cheese-dash,88-spike-grid,98-car-clash,102-table-tennis,105-cash-grab,107-star-catcher,111-beach-ball,17-track-racers}` passed 435 tests in 33 files.
- `E2E_PORT=14827 bun run e2e stage.spec.ts` passed twice across the two sizes. `bunx playwright test -c /tmp/duoqa-pw.cjs result-space.spec.ts navigation.spec.ts -g 'Mystery Faces|room results|Chess is isolated'` passed 3 tests. Cold Chess compressed JS was 100,639 bytes. Initial chess harness attempts tapped before both boards were ready and timed out. The test now waits for the guest board and host turn.
- Both workspaces passed `bun run typecheck`. Root `bun run check` passed with 80 warnings, 305 informational diagnostics and no rewrites. Root `bun run knip:ci` and `git diff --check` passed. No 3–5 player or full theme matrix checks in this batch.

## Held controls and board retests on 33d3e360 plus this batch

Local worker 18735, production bundle, Pop. Both players used independent touch contexts at 390×844, with 320×568 and 844×390 captures for every row. Each outage lasted 3.1 seconds with the socket closed. Both boards stayed mounted, with zero observed switches back to Ready or the lobby. The rows below supersede earlier reports for the specific issues retested. All are partial matches. None reached a result or rematch in this batch.

| Slug | Play and drop | Retest |
| --- | --- | --- |
| pinball-duel | Held both flippers on each phone. Dropped guest then repeated with host, lifted all four touches offline and pressed again after resume. | Fixed. Before the fix both guest flippers stayed down. All four flags now clear on both screens. |
| tank-duel | Both used drive and aim together. Repeated host and guest outages. Moved and fired again. | Fixed guest drive being lost when aiming. Both sticks neutral after either outage. |
| splat-race | Both painted, guest dropped while dragging. Lifted offline and steered again. | Fixed. Neutral sticks after recovery, verified in saved state too. |
| cop-and-robber | Both steered in the opening chase. Guest dropped. New drags on both phones. | Prior freeze fix clears the drawn sticks. No coins in this sample. |
| beetle-ball | Both steered towards the ball, guest dropped, both dragged again. | Prior freeze fix clears sticks and restores the drag hint. |
| ice-waddle | Both steered, guest dropped, both moved again. Sun collected a fish, 1–0. | Prior freeze fix clears sticks. |
| critter-stack | Host, guest and host tapped DROP, host disconnected during the second settle. Three pieces. | Fixed waiting overlay. Inactive DROP stays disabled and the entire piece is visible. |
| wobble-stack | Same three drops, host outage during the second settle. | Fixed the same obstruction. |
| animal-quiz | Picked Wolf and Bear, asked about mammals from both phones with guest outage between questions. Repeated at 320. | Fixed contrast of the secret name, answer, question and remaining count. |
| dot-bloom | Eight seed and neighbour taps through cascades, guest dropped after move three. Reached 6–6 cells. | Fixed guest orientation and hit mapping. A first run tapped too early after rejoin. Repeated with time for the board to settle. |
| flip-wrestle | Four simultaneous hop attempts with host outage after two. Saw landing after resume. | Fixed accessible name on both mats. |
| mini-soccer | Simultaneous drags before and after a host drop. No goals. | Both sticks disappeared on reconnect. Accessibility finding remains. |
| hoops-duel | Simultaneous drags, host outage while carrying, both dragged again. | Both sticks disappeared. A shot was in flight at recovery. Did not isolate automatic shooting from a release on freeze. “You baskets” and accessibility findings remain. |
| spinner-bowl | Simultaneous drags, host outage, both dragged again. Host fell over rim. | Both sticks disappeared. Accessibility finding remains. |

### Verification and outstanding coverage

- Ran the production build and local worker as above. Ran `node /tmp/b2.mjs pinball-duel tank-duel splat-race` and `node /tmp/b2.mjs cop-and-robber beetle-ball ice-waddle` with RUN=after. Repeated Pinball and Tank with HOST=1 and RUN=host. Ran `HOST=1 RUN=after node /tmp/b2mini.mjs mini-soccer hoops-duel spinner-bowl`, `node /tmp/b2stack.mjs` separately for both stacks and Animal Quiz, and `node /tmp/b2turn.mjs` separately for Dot Bloom and Flip Wrestle. Reviewed before/after captures in node_modules/.cache/room-stage/qa/.
- The shared release table covers both seats in 34 games. Nine games with an explicit cancel action cancel aim. Games with persistent targets keep them. Castle Smash still uses its existing finger-up action, which can fire a charge. This table checks action selection, not 34 browser sessions. Pinball, Tank and Splat integration regressions failed before the change and passed on both suspension and checkpoint restoration. Existing Cash Grab recovery tests passed.
- In apps-games/two-player, `bun run test test/online test/room test/seat-zone ../two-player-shared/src/games/{19-critter-stack,64-dot-bloom,66-flip-wrestle,97-animal-quiz,99-wobble-stack,106-pinball-duel,40-tank-duel,48-cop-and-robber,52-beetle-ball,115-ice-waddle,76-splat-race}` passed 438 tests across 31 files. `bunx playwright test -c /tmp/duoqa-pw.cjs room-boards.spec.ts navigation.spec.ts -g 'readable from either|Chess is isolated'` passed six checks. Cold Chess compressed JS after the final type guard measured 100,821 bytes.
- Both workspaces passed typecheck and scoped Knip. Biome checked the changed TypeScript files with one pre-existing informational diagnostic. Repository-wide Knip passed on a source archive of 33d3e360 with these changes. The shared checkout flagged another task's unfinished apps/duo-worker/src/saved-party.ts. Left that file untouched.
- At this snapshot 99 of 104 games have rows, including partial and failed attempts from independent testers. Ten Pin Bowling still needs verified swipes from the ball. No gameplay row yet for cannon-duel, carrom, mini-golf, pool-8 or putt-shot. Open findings include Mancala’s 0–0 draw label on a 24–24 board, hardcoded player colours in accessible names and duplicate turn indicators. Full theme coverage, longer matches and 3–5 player checks remain.

## Score and board wording retests

This batch builds on the held-input fixes. The independent reports above now have entries for all 104 games when combined with the first two batches. These include failures and partial runs. The latest tester notes cover Cannon Duel, Carrom, Mini Golf, Pool 8 and Putt Shot, including continued play after an outage in each. None of those five was finished.

The local production build on worker 18735 used two independent Chromium touch contexts. The result retests below used Pop at 390×844, with additional 320×568 and 844×390 captures during countdown. The reports above cover the original drop tests in these four games. This retest concentrated on scoring without repeating those outages. All four showed the same winner or draw on both phones and both players rematched.

| Slug | Play and score | Retest |
| --- | --- | --- |
| mancala | Both tapped the last playable near pit until the stores tied. | Pass. Both sheets read Draw 24–24. Tray described from your seat. |
| palm-slap | Tapped the active attacker while alternating roles. Star won 5–4. | Score fixed. Host saw 4–5 and guest 5–4. Winner still announced in the game and on the sheet. |
| court-hop | Both served and jumped at different rates. Star won 5–1. | Pass for scoring. The six lit pips matched the sheet on each phone. A separate 5–0 unit fixture verifies a shutout. |
| spot-kicks | Both swiped for shots and dives through ten kicks. Star won 5–1. | Pass for scoring. Both sheets matched the bars. A separate 5–4 fixture verifies the close win. |
| mini-soccer | Kept both fingers down throughout a guest outage, then reversed and lifted. | Zero lost boards. The shared freeze fix cancels both sticks, so steering after the countdown takes a fresh touch. No stuck knob remained. No result. |
| ten-pin-bowling | Sixteen swipes from the visible ball at (195,553), straight for host and angled for guest. Host disconnected after roll two. Both boards stayed and guest rolled next. | Pass. Four frames each, Sun won 32–0, both sheets matched and both rematched. |

The board fixture now checks both seat descriptions for mancala, rag-kick, stampede, fish-dash, spinner-bowl, mini-soccer, hoops-duel, circuit-cars, bumper-arena and blade-toss, plus “Your baskets” for Hoops Duel. This resolves the hardcoded viewer names in these reports. The earlier batch addressed Card Chase, both stack overlays and Flip Wrestle. Unresolved findings include the Castle Smash landscape hint, Blade Toss’s repeated winner, repeated turn messages in Power Kick Golf, Cannon Duel and Cup Toss, and the unconfirmed Cup Toss rematch hint. Several matches remain partial. The 3–5 player and theme matrices are incomplete.

### Checks

- Ran `node /tmp/b3play.mjs mancala palm-slap`, `node /tmp/b3play.mjs spot-kicks court-hop`, `RUN=b3 node /tmp/b3across.mjs mini-soccer` and `node /tmp/b3bowl.mjs`. Reviewed captures under node_modules/.cache/room-stage/qa/b3*.
- The new result tests initially failed for 89 pair games and four specific score cases. The final suite exercises each pair game’s real starting projection with a synthetic match result, the four reported score fixtures from both seats and the shared winner text for 15 table and group games. These are not 104 browser finishes.
- In apps-games/two-player, `bun run test test/online test/room test/seat-zone ../two-player-shared/src/games/{29-spinner-bowl,62-rag-kick,108-mini-soccer,112-hoops-duel,39-circuit-cars,104-bumper-arena,113-blade-toss,54-fish-dash,93-stampede,58-mancala,24-court-hop,34-palm-slap,38-spot-kicks}` passed 577 tests in 32 files. `E2E_PORT=14827 bun run e2e stage.spec.ts` passed both sizes. Cold Chess compressed JS measured 100,834 bytes. Both workspace typechecks, Biome on changed files, root Knip and diff whitespace checks passed.

## Batch 4 · held shots, room prompts and larger tables

These retests supersede the corresponding findings in the independent reports. The combined log covers 104 slugs, including partial runs. All browser checks below used the local production build on worker 18735, Pop and separate touch contexts. Captures are under node_modules/.cache/room-stage/qa/. The reviewed sheets include b4cancel, b4hoop, b4rel, b4drops, b4p and b4l.

### Shots and charges

At 390×844 one player kept a finger on a visible control while the other went offline and closed the socket for 3.1 seconds. After both phones resumed, the first player lifted, then made a fresh gesture. Repeated with the seats reversed. No board disappeared or returned to Ready. All rows passed this interaction check on both seats. These are short retests, with the original match depths and other sizes above.

| Slug | Held through reconnect and old lift | Fresh gesture |
| --- | --- | --- |
| snow-fight | Throws 1 and 2 stayed at 100–100 HP. | Each launched a snowball. |
| putt-shot | Pull cleared on hole 1, same player and count. | Each launched from the ball. |
| mini-golf | Fixed missing cancellation. Hole 1 stayed in aim. | Each putt went into flight. |
| power-kick-golf | Fixed missing cancellation. No charged kick on the first hole. | Each kick went into flight. |
| pool-8 | Cue reset at shots 0 and 1 without a break or roll. | Counts became 1 and 2. |
| sling-puck | Both retained four home pucks on their opening turns. | Each fresh pull slid pucks. |
| carrom | Striker stayed put on strikes 1 and 2. | Each launched the striker. |
| bullseye-bow | Aim cleared on the first end, same scores. | Scored 6 then 8. |
| dart-board | Aim cleared with the same remaining totals and thrower. | Both scored, with extra host darts to reach Star’s turn. |
| flick-soccer | Discs stayed put on flicks 1 and 2. | Both moved discs. |
| bow-rush | Loaded shot cleared for each archer. | Both fired. |
| castle-smash | Previously both fired on reconnect. Cancel now leaves zero shots, zero charge and no reload. | Each fired once and reloaded. |
| hoops-duel | Reproduced a host shot on reconnect well before the six-second shot clock. The suspended match now rejects late input. Tested each seat with initial possession in separate matches. | Each kept the ball until a new steer and lift. |

The full-state test exercises both seats across these 13 games. It checks actor and state after cancellation, including the absence of a projectile or a shot, then accepts another input. Separate match tests cover restoring golf checkpoints and an old release reaching a suspended Hoops match. The Hoops test failed before the input guard. A first guard also blocked restarted turn games, so the guard now resets on start. All six turn-game regressions passed unchanged.

### Steering and release

- At 390×844 repeated the same two-seat outage, lift and fresh drag sequence for air-hockey, brick-rally, table-tennis, crab-volley, circuit-cars, beetle-ball, cop-and-robber, crown-chase, bumper-arena, star-catcher, beach-ball, mini-soccer, ice-waddle and tank-duel. Tank used both drive and aim. All had zero tracked fingers on resume and after lifting. No retained knob or sustained automatic fire observed. This checks input cleanup during play. Pucks, balls and vehicles can keep moving under game physics.
- Repeated spinner-bowl and cracking-ice with shorter holds to interrupt live play. Both spinner controls reset while the bowl was open. Cracking Ice controls reset, but the tiles broke and rounds ended during the return. Fresh gestures were attempted in subsequent rounds. Same-round continuation remains unverified for Cracking Ice.
- The room HUD now omits redundant turn-only text when a turn is already shown and plain winner text at match end. This covers Cup Toss, Cannon Duel, Power Kick Golf, Blade Toss and custom labels in Flick Soccer, Pool 8, Ten Pin Bowling and Carrom. The tests retain actionable hints. The stage fixture checks Cannon Duel’s disabled Stop button and verifies the Castle Smash field clears its hint at 844×390.
- Fixed the six online SVG viewer names in pool-8, tank-duel, cop-and-robber, brick-rally, pinball-duel and ice-waddle. Checked both seats at 320×568 and 390×844 in the stage fixture.
- Cup Toss’s stale retry instruction reproduced in a component test after an invalid touch at tick 900 and a rematch at tick 10. Resetting online feedback outside play restores the opening ball instruction. No new full Cup Toss browser finish in this batch.

### Three, four and five players

Both games ran at each player count, with checks at 320×568, 844×390 and 390×844. Host and guest separately dropped for 3.1 seconds after actions 2 and player count + 2. All boards stayed mounted, all players continued and saw consistent results. Everyone voted Play again, the host started and the next player acted. A guest then left a live rematch at each size for each game. The leaver returned home. The remaining players saw the board and match-ended notice. Some portrait captures were overwritten by results during resizing. Landscape and outage captures remain.

| Slug | 3 players | 4 players | 5 players |
| --- | --- | --- | --- |
| poker | Split pot of 60 and later Star win. | Star won 80. | Moon won 100. |
| snakes-ladders | Moon won after 100+ rolls. | Star won twice, after 60+ and 80+ rolls. | Heart won after 100+ rolls. |

Poker players saw their own private hands and called or checked to showdown, then folded in the rematch. Snakes players rolled in turn through ladders and slides, then rolled again on rematch. Initial game-switch runs assumed the wrong opening roller. The completed reruns used the enabled Roll button to identify the starter.

### Verification

- Local scripts b4check.mjs and b4short.mjs exercised reconnects, b4.mjs and b4leave.mjs exercised group rooms. No remote room used.
- The selected online, room, stage, seat-zone and 13 affected view suites passed 632 tests across 34 files with three workers. Under concurrent checks two sound expectations had timed out or missed events. The full selection passed unchanged on rerun. Castle Smash core passed 48 tests. Both stage fixture sizes and the cold Chess check passed. Chess used 101,196 compressed JS bytes of 102,400.
- Biome passed on changed code and root Knip passed. The shared checkout had type errors in another agent’s in-progress savedRoom.ts. All three game workspace typechecks passed in an archive of 9d3e3be0 plus the listed batch files.
- Remaining coverage includes the five-theme matrix, extended play and results/rematches for partial runs above. The two-seat reconnect checks here do not count as complete matches.

## Batch 5 — remaining results, reconnect timing and themes

All previously partial matches reached a result and started a rematch on both phones. Air Hockey and Cash Grab had later complete runs above. In the 52 additional games below, both 390×844 Pop phones agreed on the outcome and displayed the same score from each player's perspective. Winner-only sheets omitted the numeric score. These were real touches on a local production build. Draws verify the draw path only.
- Sun (host, host score first) — brick-rally 5–1, bullseye-bow 54–50, carrom 4–2, cheese-dash 3–0, circuit-cars (winner only), crab-volley 5–0, crown-chase 2–1 in rounds, gobble-gators 50–38.
- Sun (host, host score first) — knife-toss 9–0, mini-golf 1–0, shape-snap 2–0 in rounds, shield-fleet 10–8, sling-puck 2–1, track-racers 2–0 in rounds, wheelie 2–1 in rounds, wobble-stack 2–0 in rounds.
- Star (guest, host score first) — beach-ball 0–3 in rounds, beetle-ball 1–3 in rounds, bow-rush 58–70, cab-dash 1–2 in rounds, car-clash 0–5, card-chase (winner only), critter-stack 1–2 in rounds, dart-board 1–0 remaining.
- Star (guest, host score first) — fish-dash 0–2 in rounds, flip-wrestle 1–3 in rounds, hoop-flap 0–9, pinball-duel 1–5, pool-8 (winner only), power-kick-golf 5–6, rag-kick 1–3 in rounds, reel-race 18–24.
- Star (guest, host score first) — rocket-barrage 4–10, spike-grid 1–3 in rounds, spinner-bowl 0–4 in rounds, splat-race 0–2 in rounds, sushi-snatch 2–15, table-tennis 5–7, timber-tap 2–3 in rounds.
- Draw (level, host score first) — block-hop 1–1 in rounds, cannon-duel 0–0 in rounds, cop-and-robber 0–0, flick-soccer 0–0, flow-hoops 0–0, hoops-duel 0–0, ice-waddle 0–0, mini-soccer 0–0.
- Draw (level, host score first) — putt-shot 28–28, snow-fight 0–0 in rounds, stampede 2–2 in rounds, star-catcher 1–1, tank-duel 0–0 in rounds.

- Cracking Ice host and guest each went offline for 280 ms. Both screens stayed on the same live round through reconnection and countdown. Both seals moved on new drags before the starting tiles broke.
- Chess Fool’s Mate and Rock Paper Scissors 3–0 each had host and guest outages for 1.3 seconds just before and immediately after final input. All eight finished on both boards and rematched. The Chess host caught up from a ply behind. No after-input case needed the final move repeated.
- All five themes at 320×568 and 390×844 covered settings, appearance, join approval, lobby and opening play in palm-slap, court-hop, rock-paper-scissors, flow-hoops, air-hockey, shield-fleet, pair-flip, shut-the-box, chess, tic-tac-toe, rocket-barrage and block-hop. These were layout samples, not full games in each theme.
- Fixed online rival clipping in Shut the Box, launcher overlap in Rocket Barrage, low-contrast feedback, false target claims after timed Reel Race, Cheese Dash and Hoop Flap results, and Carrom’s counter freezing at 30 of 60. Regression checks passed. The isolated production build loaded Chess in 101,194 compressed JS bytes.
