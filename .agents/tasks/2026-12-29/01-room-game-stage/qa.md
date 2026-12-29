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
- mancala — partial. Both players repeatedly tapped rightmost nonempty near pit through 20 moves, extra turns and 24–24 draw. Host dropped after move 3, both boards stayed mounted, rematch worked. Sizes fit. Possible wrong score (one run only): sheet says “Draw 0–0” under the two 24 stores. Confirmed source online/names.ts:23 counts round wins. Label as rounds or omit 0–0 to avoid confusion. /tmp/qa1/shots/mancala-result-0.png.
- critter-stack — fail (cosmetic, twice). 11 alternating drags and DROP presses over successive towers, host drop during second settle, neither board lost, both continued. No final sheet reached. Guest “Waiting” covers part of hovering piece at 320 (see /tmp/qa1/shots/critter-stack-320-1.png), also host when waiting behind a four-piece tower at 390 (critter-stack-result-0.png). Expected an unobstructed view, with Their turn in the bar. 19-critter-stack/StackSeat.tsx:172–175.
- wobble-stack — fail (cosmetic, same shared overlay reproduced across both games). Start as guest at 320, wait on host's first turn. “Waiting” covers the bottom half of the piece, expected unobstructed view. /tmp/qa1/shots/wobble-stack-320-1.png, same location 19-critter-stack/StackSeat.tsx:172–175. Both dragged and dropped through multiple towers, guest disconnected during settle, neither board lost, both played after. Final sheet not reached.

#### Group 2

- **mystery-faces** fail · cosmetic confirmed twice. As host guess guest B1 correctly. Guest reads “Sun found You’s face!” instead of “Sun found your face!” See apps-games/two-player-shared/src/games/2-mystery-faces/FacesSeat.tsx:31 and /tmp/qa2/pics/mystery-faces-{result,repeat}-1.png. · A1/B1 secret picks, guest drop between picks, correct B1 guess, result and rematch. Both grids stayed mounted.
- **reversi** pass · 19–45, all 60 placements, · full game using legal dots, host dropped after first move. Result and rematch reached.
- **bubble-nim** partial · six full-row drags. Guest drop at 18 left, boards retained and resumed through round win and next round. Match sheet pending.
- **pair-flip** pass · 4–6, · memorised visible cards, both seats, host drop after 3 flips, result and rematch.
- **snakes-ladders** pass · 29 rolls to Star square 100, guest drop after 3 rolls, no mount losses. Both voted Play again, host Start game on board overlay.
- **fleet-hunt** pass · Star sank 4 of 4, · both Random, Ready, aimed and fired using coordinates from each visible setup. Host drop after third shot, result and rematch.
- **tri-match** pass · 6–2, · Claim then tapped valid sets on both screens (14 input cycles). Guest drop, both boards mounted. Result and rematch.
- **mole-pop** partial · tapped own rising moles to 18–2. Host drop, both boards mounted. Stopped during play.
- **hammer-strike** pass · 162–91, · both struck the gauge (24 input cycles). Guest drop, both boards mounted. Result and rematch.
- **knife-toss** partial · both launched knives, saw score gains and collision penalties, stopped at 13–0. Host drop, both boards mounted. Stopped during play.
- **quick-shot** partial · both locked and fired through 3–4. Guest drop, both boards mounted. Stopped during play.

#### Group 3

- quick-math — PASS. Both tapped correct answers, host dropped at 1–1, both boards stayed, continued to 10–2 and both rematched at 0–0. All three choices fit at both sizes. Sheet reports round wins 1–0 while points remain in bars.
- tug-of-war — PASS sampled gameplay. Both tapped 3 times, guest dropped, both screens showed game and automatic countdown, host continued to 3–0 and both rematched. First 6s wait expired mid-countdown. Retest observer contaminated by earlier observer after game switch, so uninterrupted mounting verified visually only here.
- track-racers — FAIL, wrong, reproduced twice. Hold both throttles 0.6s at (195,550), take host offline, release both 1.3s into outage. Boards stay mounted and resume, but both cars accelerate unattended instead of braking. Second run speeds rose 80/95 → 192.5/207.5 → 300/300 and both hints still say Easy in the bends. New down/up restored Hold to race. Likely apps-games/two-player-shared/src/games/17-track-racers/RacerSeat.tsx:44–48,79–81 (OFF lost during freeze). /tmp/qa3/captures/track-racers-{drop,idle,idle2,lift}-0.png and -1.png. Did not finish race.
- fruit-slash — PARTIAL. Guest drop scheduled. Evidence pending manual review.
- road-dodge — PASS. Both steered to opposite lanes, host drop with no board loss, both returned to centre and crashed together. More swerves in later rounds, guest won 3–0 and both rematched. Smaller captures at first-round dead heat.
- flip-runner — PASS. Both flipped right, guest dropped, boards stayed, both flipped left on recovery. Continued host flips until guest won 3–0. Both rematched. Runner is small in landscape, whole stage accepts taps and rotation hint visible.
- hoop-flap — PARTIAL. Both flapped three times, host disconnected, boards stayed, 18 further taps each lifted both balls. No baskets, result or rematch verified.
- hot-potato — PARTIAL. Tapped green window on both seats, guest dropped mid-flight at 2–1 passes. Both boards stayed and continued to 3–3 passes, then later rounds. No result within 45s harness wait, rematch untested.
- pinball-duel — FAIL, wrong, reproduced with host then guest offline. Both players hold left and right flippers together (81,636 and 300,634), lift all fingers 1.3s into outage. Boards stay. All four flippers remain raised after restart with no fingers down. Expect released. Fresh press/lift lowers them. See /tmp/qa3/captures/pinball-duel-{idle,idle2,off}-0.png and -1.png. Likely 106-pinball-duel/flip.ts:33–38,52–53 and PinballSeat.tsx:72. Result not exercised.
- tank-duel — FAIL, wrong, reproduced guest then host drop. On each screen simultaneously drag drive (81,636)→(116,563) and aim (300,634)→(276,555), hold through drop, release all 1.3s into outage. Boards stay. Both sets of sticks still drawn deflected after countdown instead of neutral, both report held=true. Fresh drag/release clears. No claim of continuous movement (rocks blocked travel). Likely 40-tank-duel/sticks.ts:50–58 and TankSeat.tsx:77,138–145. /tmp/qa3/captures/tank-duel-{idle,idle2,off}-0.png and -1.png. Did not finish.
- cop-and-robber — FAIL, cosmetic, reproduced host and guest drops. On both phones drag (182,636)→(258,565), disconnect, lift during outage. Boards stay. Both floating sticks remain drawn deflected on recovery despite no touch. Actors stop, fresh opposite drags move them and clear sticks on release. Expected neutral hidden sticks. 48-cop-and-robber/ChaseSeat.tsx:62–71,134 and stick.ts:30–35. /tmp/qa3/captures/cop-and-robber-{idle,idle2,off}-0.png and -1.png. First leg only. Both roles spawn top left in leg 1 (no permanent goal end), controls map correctly.
- beetle-ball — FAIL, cosmetic, twice. Both drag (182,636)→(258,565), guest then host outage, lift during each. Both boards stay. Beetles stop but centred touch circles and Push the ball home remain with no touch. Expect hidden stick and Press and drag to steer as seen after fresh reverse drags and release. 52-beetle-ball/BeetleSeat.tsx:40,121–128 and sink.ts:35–40. /tmp/qa3/captures/beetle-ball-{idle,idle2,off}-0.png and -1.png. Played first round only.

## Combined verification

- Used the first milestone build and worker commands, then ran `node /tmp/rounds.mjs cash-grab`, `node /tmp/rounds.mjs air-hockey`, `node /tmp/chess4.mjs chess`, `node /tmp/play4.mjs tic-tac-toe rock-paper-scissors shape-snap`, `node /tmp/play4.mjs dots-and-boxes super-tic-tac-toe`, `node /tmp/play4.mjs checkers shut-the-box poker`, `node /tmp/board4.mjs checkers shut-the-box`, and `node /tmp/shut4.mjs shut-the-box`. Harness timeouts are described in the rows above.
- Ran `node /tmp/rt.mjs` with each of the groups `bullseye-bow dart-board flick-soccer`, `shield-fleet rocket-barrage crown-chase timber-tap`, `block-hop cab-dash wheelie splat-race cheese-dash` and `spike-grid car-clash table-tennis star-catcher beach-ball`. Ran `node /tmp/card4.mjs card-chase`, `node /tmp/track4.mjs track-racers`, `node /tmp/pin4.mjs pinball-duel` and `node /tmp/pin4g.mjs pinball-duel`.
- In apps-games/two-player, `bun run test test/online test/room test/seat-zone ../two-player-shared/src/games/{1-card-chase,2-mystery-faces,27-flick-soccer,53-crown-chase,69-wheelie,76-splat-race,80-cheese-dash,88-spike-grid,98-car-clash,102-table-tennis,105-cash-grab,107-star-catcher,111-beach-ball,17-track-racers}` passed 435 tests in 33 files.
- `E2E_PORT=14827 bun run e2e stage.spec.ts` passed twice across the two sizes. `bunx playwright test -c /tmp/duoqa-pw.cjs result-space.spec.ts navigation.spec.ts -g 'Mystery Faces|room results|Chess is isolated'` passed 3 tests. Cold Chess compressed JS was 100,639 bytes. Initial chess harness attempts tapped before both boards were ready and timed out. The test now waits for the guest board and host turn.
- Both workspaces passed `bun run typecheck`. Root `bun run check` passed with 80 warnings, 305 informational diagnostics and no rewrites. Root `bun run knip:ci` and `git diff --check` passed. No 3–5 player or full theme matrix checks in this batch.
