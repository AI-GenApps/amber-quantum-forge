# Room TV

Status: approved 2026-12-30. Steps 1 to 3 are live and checked. Step 4 passed on an Android TV emulator and awaits a real TV. Step 5 includes Ludo, Housie and Crazy Eights. Screens: [screens.html](screens.html).

A TV joins one room of 2-5 players as a screen. It takes no seat, sends no moves and follows the room when the game changes. Web page first, then an Android TV app around the same page.

## Rules
- The server builds a separate public view for the TV. Hands, fleets, secret picks and blind choices are never sent to it.
- Every game has at least a score view (names, score, whose turn), so the TV is never blank.
- Players of fast games look at their phones. The TV is for the audience.

## Found while planning
Rooms refuse every game except Poker and Snakes & Ladders unless exactly two people are in the room (`apps/duo-worker/src/saved-game.ts:111`, `party-state.ts:43`, `saved-validation.ts:111`). "Two play, the rest watch" must be built before Chess on TV is useful in a room of 3-5.

## Steps
1. Pick two players while the rest watch, with winner stays or take turns. TV connect, lobby, score view for all games, Chess and Checkers.
2. Poker and Snakes & Ladders on TV. Snakes & Ladders runs between phones, so this step adds the phone-to-TV feed.
3. Bowling, Darts and Dice Sheet for 2-5 players. Keep one-device and bot play unchanged.
4. Android TV app. The owner will test on Android TV.
   - 4b. Cast button, only after the app is finished. Built in its own worktree and delivered as a PR, not pushed to main.
5. New games: Ludo (2-4), Housie (2-5), Crazy Eights (2-5).
6. New games: Quiz Night (2-5), Sketch & Guess (3-5).
7. Full TV layouts for the remaining groups, most played first.

## The original 104 games
| Group | Count | Games | TV treatment |
|---|---|---|---|
| Everyone plays | 5 | poker, snakes-ladders, ten-pin-bowling, dart-board, dice-sheet | Full layouts in steps 2 and 3 |
| Server board and dice | 9 | chess, checkers, backgammon, wall-dash, dot-bloom, dice-sheet-2, shut-the-box, pair-flip, card-chase | Full layouts. Chess and Checkers step 1, rest step 7b |
| Phone-to-phone board | 7 | tic-tac-toe, four-in-a-row, super-tic-tac-toe, reversi, mancala, dots-and-boxes, bubble-nim | Full layouts in step 7a |
| Turn-based aiming | 15 | snow-fight, putt-shot, cup-toss, bullseye-bow, critter-stack, cannon-duel, flick-soccer, pool-8, bamboo-slice, bag-toss, sling-puck, mini-golf, carrom, wobble-stack, power-kick-golf | Full layout, step 7 |
| Secret choices | 7 | fleet-hunt, mystery-faces, animal-quiz, rock-paper-scissors, spot-kicks, hammer-strike, topping-memory | Public view, reveal at the end, step 7 |
| Side-by-side races | 16 | track-racers, flip-runner, mole-pop, fish-dash, timber-tap, block-hop, cab-dash, wheelie, reel-race, castle-smash, spike-flap, flow-hoops, hoop-flap, road-dodge, stampede, beat-match | Both lanes side by side for the audience, step 7 |
| Shared arena | 29 | air-hockey, court-hop, spinner-bowl, circuit-cars, tank-duel, shield-fleet, crab-volley, cop-and-robber, rocket-barrage, frog-flies, beetle-ball, crown-chase, rag-kick, cracking-ice, flip-wrestle, splat-race, cheese-dash, spike-grid, car-clash, brick-rally, table-tennis, bumper-arena, pinball-duel, star-catcher, mini-soccer, beach-ball, hoops-duel, blade-toss, ice-waddle | Audience view, step 7, Mini Soccer and Circuit Cars first |
| Quick reflex | 16 | palm-slap, shape-snap, tri-match, common-symbol, quick-shot, knife-toss, tug-of-war, sushi-snatch, gem-snatch, bow-rush, quick-math, gobble-gators, sumo-tap, hot-potato, cash-grab, fruit-slash | Score view only |

## Owner decisions (2026-12-30)
- Keep all five new games. Ludo is built inside Thumbfoolery rooms and its wins count in the room's scores.
- When only two can play, the winner stays and the next person in line comes in. The room owner can choose the two players instead.
- Finish the Android TV app first, then add Cast through a PR from a worktree.
- No users yet: no compatibility, migration or rollback work.

## Step 1 parts
- [x] 1a. Two play, the rest watch (rooms, queue, phones). Reviewed. Commit /49.
- [x] 1b. TV connect, TV lobby, score view for every game, Chess and Checkers boards. Ship on its own.

## 1a implementation notes
Saved rooms keep an ordered list of member IDs. The first two online members play. Selecting a game freezes those two IDs until the game ends. The first player runs phone games, even when the owner watches. After a confirmed result, everyone returns to the lobby with the winner first and the other player last. On a draw the first player goes last. Choosing players puts them at the front in tap order and preserves everyone else's order.

The saved roster exposes the two IDs, the waiting order and public turn and score when available. Only players get a table view. Poker and Snakes & Ladders still use the full room. No TV connection in this part.

1a reviewed on 30 December. The final board stays up until each person taps on. Disputed results free the room without a score. Worker 180, protocol 11, web 2,178 and saved-room browser 61 tests passed.

The release checks now run as parallel jobs (`verify`, `party`, two `pairs` shards) with every test kept.

## 1b implementation notes

The web entry loads the TV screen separately at `/tv`. A temporary Party object named for a six-character code holds the unpaired socket for three minutes. The QR opens `/join#tv=…` on the same site or the associated phone app. The phone can also scan or type the code under **Room menu → Show on TV**. The room authenticates the member, checks rate limits and asks for confirmation tied to the current TV before replacing it.

The code object sends a fresh viewer secret only to its TV and returns its digest to the room. The TV stores its key locally, authenticates in a WebSocket frame and reconnects on wake or connection loss. The room can revoke it without touching a seat. The owner and the member who paired it can disconnect it. Removing that member also disconnects it.

The Worker sends a separate public frame with names, room wins, availability, lineup, public scores and turn where known. Chess and Checkers share the same public board with phone watchers. The result holds for up to 20 seconds or until another game is chosen. Poker shows chip counts. Phone games show room wins, players and pause state until the next part adds live data.

Browser coverage lives in `saved-tv.spec.ts` in the pilot workflow’s verify job on a fresh Worker. Set `TV_SHOTS` to capture screenshots. The separate theme run also exercises the watcher at both phone widths.

30 December verification passed for all 198 Worker, 13 protocol, 2,178 web and 18 mobile tests. The 90-case combined browser run passed 87 cases. The three timeouts during admission or reload passed on fresh Workers. The final TV suite passed all six cases, the lineup and navigation rerun passed five and the theme run passed four. No skips. Chess loaded 94,348 compressed JS bytes. Screenshots are in `/tmp/room-tv-1b/`. A physical remote, camera, device wake lock and native app link launch still need device checks.

## 1b review on 30 December

The TV now waits for the code server to resolve a renewal, retries a new grant for up to three backoff intervals and asks for confirmation before leaving. Playing colors follow the pair after rotation. Choosing another game clears the result display. An authenticated viewer is excluded from the room socket count.

Verification covered 215 Worker tests, 12 TV browser cases and 22 local browser cases. The production Chess route loaded 101,328 compressed JS bytes after removing JavaScript preload lists from the game catalog. Its CSS preloads remain in place. The bundle targets ES2022. Tests simulated missing dynamic viewport units and AbortSignal.timeout on current Chromium. A Chromium 90 device still needs a direct check. Screenshots and run logs are in `/tmp/room-tv-1b-review/`.

## Step 2 implementation notes

- [x] Poker. The Worker builds a public table directly from the game state. Live frames contain community cards, pot, dealer, seats, chips, street stakes and public actions. Only a contested showdown includes the remaining players’ pairs and hand labels. A fold win shows no cards. Saved rooms play one hand per match. The first six seconds of the 20-second result window show the settled hand and payouts. Play again starts a fresh deal.
- [x] Snakes & Ladders. The leader attaches a game-specific public board to the existing progress vote or finish report. The optional payload is validated separately so an invalid board cannot reject a valid vote. The Worker checks the connection, leader, match, game, seats, move, turn and winner. It allows a burst of four updates and replenishes one every 100 ms. The latest accepted board rides the existing room write, survives sleep and is available on viewer authentication. Only viewers receive live board updates. Before the first roll, the Worker derives the starting positions from the seats and round. The phones retain control of the rules and result confirmation.
- [x] TV layouts reuse the room type, colors, remote controls and safe area. Poker uses the dark felt layout from screen 4. Snakes & Ladders reuses the local SVG board and follows its snake curves. Numbered pieces match the phone seat colors. Reduced motion, reloads and missed frames snap to the current positions.
- [x] Verified pilot, party, theme and dummy production builds, theme isolation, 30 theme captures, both static checks and both Worker dry runs. Inspected real room captures at 1280×720 and 1920×1080 in `/tmp/room-tv-2/`. Production cold Chess loaded 101,260 compressed JS bytes against the 102,400-byte limit.

Root check, typecheck and Knip passed. Unit tests passed for Worker (219), protocol (15), selected core (407), Snakes (39), web (2,178), mobile (18), inventory (1) and themes (4). Browser passes included local (22), reconnect (10), loss/settings (8), TV (16 twice), themed (1), invitation/settings (2), production theme (1) and production scenarios (25). Paired shards recorded 61 and 62 passes and 14 and 4 skips. One older Worker admission timeout passed on isolated retry. All 17 gated party/group cases passed with party enabled. TURN relay remains unverified without RELAY_SECRET. Physical TV hardware remains untested.

## Step 3 implementation notes

Saved rooms seat the two to five online members at selection. The opener rotates with the match generation. Someone away at selection can watch on return and join when the game is selected again. An enrolled player keeps their seat through a disconnect and the room waits on their turn. A seated player’s permanent departure follows Poker. It cancels the active match without credit, transfers ownership to an eligible successor when needed and unpairs a TV linked by the departing member.

The Worker checks membership, turn, revision, match and sequence before applying a bounded action. It persists each accepted position and uses table results for room standings and By game. Phones and TV load their play screens on demand. The acting phone starts playback on release. Other screens replay the accepted throw from the public frame. Reloads restore the position without replaying old throws.

- Bowling uses the existing lane simulation and four-frame scorecard for each seat. Tied leaders get up to three roll-offs. Saved rooms wait for input without a bowling timeout.
- Darts uses the existing sight, sway and release rules. The phone sends drag and timing measurements, and the Worker supplies the phase and scores the landing. Each player gets up to three darts. Bust restores the start of the turn. Complete the round after an exact checkout, compare final darts and give tied leaders up to three closest-to-bull attempts. Without a checkout the lowest remaining score after round 12 wins.
- Dice Sheet uses the classic 13 rows and the 35-point upper bonus at 63. Only the Worker rolls dice. The TV displays holds, row previews, the latest choice and all totals. Equal high scores draw.

### Step 3 review on 30 December

Returning spectators now see live play without player controls or change requests. Leaving or removing a spectator keeps play running. Play again keeps the original seats and waits for disconnected players. Selecting the game again seats everyone online. Bowling now calls ten pins after a gutter a spare on phones and TV. Added coverage for spectator exits, rematch seats and credit, bowling bonuses, round 12 and equal Dice Sheets.

Review checks passed for all 70 typecheck tasks, root check with warnings, Knip, Worker (233), protocol (16), core room (16), the bowling display test and TV (23). A Worker probe returned 404 during a pilot rebuild. All 233 passed after the build finished. Both bowling cases and the expanded spectator exit test passed again. Production cold Chess loaded 101,283 compressed JS bytes.

### Step 3 verification on 30 December

- Root check passed with warnings, all 70 typecheck tasks passed and Knip passed. Unit passes included protocol 16, selected core 641 including 14 room cases, Snakes 39, Worker 232, web 2,178, mobile 18, theme inventory 1 and theme checks 4.
- Browser passes included local modes 22, reconnect 10, loss/settings 8, TV 22, party/group 17, five-theme rooms 3, themed group 1, invitation/settings 2, production theme 1 and production scenarios 25. Paired shards passed 62 each and skipped 14 and 4 respectively. The 17 party/group cases passed with the gate enabled. The local TURN case still needs RELAY_SECRET and a relay.
- The six new TV cases passed twice with three or five phones, a phone reload, a TV reload and three TV sizes. Earlier runs exposed a gesture timing issue and a race between receiving a frame and sending the next move. Theme isolation caught unscoped selectors and the live theme checks caught Rush tile overflow. The corrected runs passed. A repeat web run missed a Carrom tap sound once. All 20 Carrom tests passed separately and all 2,178 web tests passed again.
- Pilot, party, theme and dummy production builds passed, along with theme isolation, 90 theme captures, offline report validation, both static checks and both Worker dry runs. The final production Chess route loaded 101,277 compressed JS bytes against the 102,400-byte limit. No live deployment or physical TV checks.
- Inspected screenshots in `/tmp/room-tv-3/`. Each game slug has `-mid.png` and `-result.png` for five players at 1280×720 and `-{acting,waiting}-{320,390}.png` at 320×568 and 390×844. The `looks/` folder includes the 30 additional themed phone captures.

## Step 4 notes

`apps-games/two-player-tv/` is a native Android WebView app for `/tv`, with separate live and staging builds. The manual **Thumbfoolery TV** workflow tests the staging build on an Android TV emulator: remote, live staging room, Chess, restart, background and network loss. Screens are in `apps-games/two-player-docs/android-tv/`. Still open: a real TV, a signed release build and the Play listing.

## Step 5 · Ludo

Ludo is the first room-only entry. The web room catalogue has 105 games. Connected mobile builds have 104 because Poker remains excluded. Local catalogues stay at 104 on web and 103 on mobile. Home and search open a rules card with a room action. Only saved rooms offer Ludo in the picker.

The first four online members in line play. A fifth can watch. Play again keeps those seats and rotates the opener. The Worker rolls, sends the roll, then resolves a forced move or pass after 800 ms using the saved room alarm. The deadline stays on the server. With multiple legal moves the player can tap a token or a numbered button, including when several pieces share a square. The first player to bring four pieces home wins. Room standings and By game use the existing table result.

The public position includes the last move and captures. Phones and TV advance one square at a time for consecutive frames, snapping on reload, a gap or reduced motion. The core parity test runs Classic dice and moves through both engines until the first finisher for two, three and four seats.

### Ludo verification on 30 December

- Root check passed with warnings and 70 typecheck tasks passed. Root Knip passed after registering the Android TV smoke scripts.
- After an independent review fixed three bugs (overlapping home-lane squares, legacy rooms accepting Ludo, wrong TV lineup after a result), passed 17 protocol, 5,984 core, 242 Worker, 2,182 web, 18 mobile and 22 local browser cases. Both mobile builds passed verification and browser smoke checks. Pilot and production passed static checks and pilot passed theme isolation.
- Passed 25 TV, 17 party, 10 reconnect, 8 loss/settings and 25 production browser cases. The additional pilot run passed 124 with 18 skips. The party run covered 17 skips. Local TURN still requires a relay and credentials.
- Cold production Chess loaded 101,574 compressed JS bytes against a 102,400-byte limit. No live or staging traffic or physical device tests. Screenshots are in `apps-games/two-player-docs/room-tv/`.
- Both Ludo cases passed again with a direct board tap and numbered moves. The test spaces each phone's taps by at least 200 ms to stay below the Worker command limit. Theme checks passed 4, themed group and production theme passed 1 each, invitation/settings passed 2. Offline report validation decoded 550 images and all five covers.

## Step 5 · Housie

Two to five online members play together in a saved room. The Worker deals private 3×9 tickets and keeps the remaining balls in room storage. It calls after three seconds and every five seconds thereafter while any seated phone is connected. Reconnection restarts the interval. The last call opens a fixed 20-second window.

Phones keep marks for the current match across reloads. Claims use the server’s calls and can cross a new draw. Early Five and each line score one point. Full House scores three and ends play. The highest score wins, with Full House breaking a tie. The TV and spectators receive calls, prizes, scores and hit counts only. See the [room captures](../../../../apps-games/two-player-docs/room-tv/README.md#housie).

Review added claim feedback, clearer missed-call marks, a closed prize list at game over and a local build flag for fast draws. Verification passed 5,993 core, 250 Worker, 17 protocol, 2,184 web and 18 mobile tests. All 44 TV and party browser cases passed. The two Housie cases passed again with the five themes after fixing ticket width at 320 px. Production cold Chess loaded 101,733 compressed JS bytes. No live or physical device tests.

## Step 5 · Crazy Eights

Two to five online players share one deck in a saved room. Each phone sees only its own sorted hand. The Worker validates turns, wild suits and draw restrictions, recycles the discards and waits for offline players. The TV and spectators receive counts, the top card, suit and last move. Emptying a hand wins. A full cycle of passes without drawing settles by lowest hand value, with tied lows drawing. Rematches rotate the opener and By game records the result. See the [room captures](../../../../apps-games/two-player-docs/room-tv/README.md#crazy-eights).

The connected catalogue has 107 games on web and 106 on mobile. Local catalogues remain at 104 and 103. Three-step instructions for batches 6–10 load with the rules screens. The web test harness schedules Preact effects as microtasks so sounds no longer depend on a browser frame beating a timer.

Local verification passed 6,001 core, 258 Worker, 17 protocol, 2,186 web and 18 mobile tests. Both full web runs passed. All 47 TV and party cases passed, including a five-phone rematch and a two-phone empty stock finish at 320 px. Production cold Chess loaded 100,124 compressed JS bytes. No live or physical device tests.

Independent review added device Back handling for suit selection, feedback when a move cannot be sent, a bundled rules fallback if the instructions chunk fails and a 25-card scrolling check. Updated captures and verification passed 6,001 core, 258 Worker, 17 protocol, 2,188 web, 18 mobile, 47 combined TV and party cases and 3 themed Crazy Eights cases. Cold Chess loaded 100,166 compressed JS bytes. Chromium displayed the original rules when the instructions request was blocked.

## Step 5 · Quiz Night

Two to five seated players answer together in a saved room. The Worker reserves ten questions on deal, with four easy, four medium and two hard. It shuffles choices and remembers used IDs across games until the room needs a new pool. The reviewed 300-question bank stays in the Worker. Only the current prompt, options, lock status and the recipient's own answer are available before the reveal.

The room alarm gives a three-second preview, up to 15 seconds to answer and five seconds to review. Each correct answer earns 500 plus up to 500 for speed, rounded to ten using server arrival time. The last online answer closes the question. An empty table holds the next preview until a player returns. Tied leaders draw. Play again keeps the seats. Reselect to include new arrivals. See the [phone and TV captures](../../../../apps-games/two-player-docs/room-tv/README.md#quiz-night).

Local verification passed 6,010 core, 265 Worker, 17 protocol, 2,190 web and 18 mobile tests. All 50 TV and party cases passed. All three Quiz Night cases passed again across five themes after improving contrast on Pop and Puff. Production cold Chess loaded 100,334 compressed JS bytes. No live or physical device tests.

Independent review added mid-game admission for watchers, retry after an unconfirmed tap loses its connection, a stable countdown on repeated frames, larger TV prompts, aligned options and spoken reveal feedback. Refreshed all six captures. All 6,010 core, 266 Worker, 17 protocol, 2,190 web and 18 mobile tests passed. The browser run passed 50 of 51 cases. Housie timed out before creating a room and passed on a six-case Housie and Quiz Night rerun. All four themed Quiz Night cases passed. Production cold Chess loaded 100,333 compressed JS bytes. Human theme approval and physical device checks remain pending.

## Step 6 · Sketch & Guess

Three to five seated players draw twice each, with a rotating opener. The Worker deals three mixed-difficulty choices per turn from 300 words. It handles the 10-second choice, 60-second drawing, two hints, private guesses, speed scoring and five-second reveal. A drawer offline for ten seconds voids the turn. The next waits for two players online.

The TV and phones replay numbered drawing batches. A separate room SQL log supplies snapshots after reload, missed batches and Worker restarts. The log clears after reveal. See the [phone and TV captures](../../../../apps-games/two-player-docs/room-tv/README.md#sketch--guess).

Review found that a missing acknowledgement or reconnect could erase queued edits. The phone now reconciles them against the server sequence and stops an active stroke when the canvas moves or resizes. Larger themed clues and a steady red countdown appear on both screens. All 481 accepted spellings map to a single clue each.

Local checks passed 6,018 core, 275 Worker, 17 protocol, 2,195 web and 18 mobile tests. The TV and party run passed 53 of 54 cases. The legacy Tic Tac Toe menu timed out once and passed three consecutive reruns unchanged. The three themed Sketch & Guess cases passed. Production cold Chess loaded 100,531 compressed JS bytes. Human theme review, live and physical device checks remain pending.

## Step 7a · Two-player boards

Tic Tac Toe, Four in a Row, Super Tic Tac Toe, Reversi, Mancala, Dots and Boxes and Bubble Nim now show the [live board and last move](../../../../apps-games/two-player-docs/room-tv/README.md#two-players-and-a-tv) beside the players, scores and turn. Two people play and up to three watch. The TV shows the starting position, follows the rounds and keeps the final board for the usual 20 seconds before the line-up.

All seven games have public positions. The first player in the pair sends the board with the progress vote or finish report. The Worker checks the connection, pair, match and game. It checks consecutive moves against the game rules. After a gap it checks the new position, round, scores and winner without reconstructing the missed moves. A bad board leaves the vote alone. Only viewers receive the updates. During a burst the room keeps the newest accepted position for the next update. Reloads and missed TV frames show the current board without replaying moves.

The TV also shows red Hearts and Diamonds in Crazy Eights. Ludo stacks show the player letter above the count. The local browser checks cover all four letters and stacks of two to four.

Review fixed missed leader updates, including a lost finish. On reconnect or resume the phone resends the latest progress for that match. Finish retries retain the board across reloads. Snakes & Ladders shares both fixes and already accepted gaps. The four single-round games show their own totals beside each player. Super Tic Tac Toe outlines the last square separately from the next board.

Local checks passed 6,018 core, 288 Worker, 17 protocol and 2,198 web tests. The full browser runs passed 43 saved-TV, 10 party and 9 group cases. These include two moves during a room connection interruption, catch-up without a tap, reloading the winning board, rematch, long names, a pass and a draw. Across 59 local moves the median delay from phone tap to TV update was 34 ms and the longest was 191 ms. Production cold Chess loaded 100,599 compressed JS bytes. All seven games passed automated checks across five themes. Human theme approval, live and physical device checks remain pending.

## Step 7b · Boards from the room

Backgammon, Wall Dash, Dot Bloom, Dice Sheet 2, Shut the Box, Pair Flip and Card Chase use the Worker’s [public position](../../../../apps-games/two-player-docs/room-tv/README.md#boards-from-the-room). Two people play while the other phones and TV watch. The Worker saves the last landing, die change, scored row or shut tiles when the rules do not retain them. Each frame stands alone. The result board lasts up to 20 seconds. Saved table games end at the first core outcome, including games with longer local series. Rematches start a new board.

The Worker selects public fields for each game and checks a strict schema. Pair Flip sends identical backs and only the visible symbols. Card Chase has no hands. It sends the shown card, three recent discards at most and the deck count. The other five have open positions. Dice are generated on demand. No seed, draw order or future roll goes to the TV.

Local tests serialize all seven games through the result and expiry. Changing hidden faces or reversing the draw pile leaves the public board unchanged. Three browser cases check actual viewer frames, two phones, a watcher, game changes, a Pair Flip reload and the final Shut the Box board after reload. The screenshots are local captures at 1280×720. The same layouts passed safe-area checks at 1920×1080.

Local verification passed 6,018 core, 2,198 web, 17 protocol, 295 Worker, 46 saved-TV, 10 party and 9 group tests. Typecheck, Knip, root check, pilot isolation and the five theme checks passed. Cold production Chess loaded 100,595 compressed JS bytes. No live or physical device tests.

Independent review on 31 December 2026 made the red dot solid and the blue ring open on all four boards with those marks. Empty bars no longer show a checker. Card Chase marks both home totals. Blocked rolls and automatic passes explain the turn change. Highlight storage is limited to Backgammon, Dice Sheet 2 and Shut the Box. The review checked all seven late positions and results with long names and refreshed the seven pictures.

Review checks passed 6,018 core, 2,198 web, 17 protocol, 18 mobile, 296 Worker, 46 saved-TV, 10 party, 9 group and 6 continuity cases. The local browser suite covered 241 cases. The stage inventory now includes the five room games. Four movement and input checks failed under parallel load and passed unchanged with one worker. Theme inventory, verification and both themed room cases passed. Physical screens and human theme approval remain pending.

## Step 7c · Live phone games

[Seven local captures](../../../../apps-games/two-player-docs/room-tv/README.md#live-phone-games--local-captures-at-1280720). All seven use the real-time runner. Air Hockey uses its online view to show both halves. Track Racers already draws two lanes on one oval, so the TV keeps that shared view.

Use the authenticated room socket. The leader has already sent the other seat's 20 Hz WebRTC update before the audience callback runs. Only when a viewer is present does the leader load the public projection and sample every six simulation ticks, plus phase changes. Ordinary games remain score only. Add a field schema in the protocol, a layout and score label in the lazy TV view. Use a separate projection for concealed games. The permissive real-time phone schema alone cannot consent to sharing. For Rock Paper Scissors only the lock flags and beat are shown until reveal. Neither past throws nor a seat's own pick travels to the room.

The Worker binds the first active player's connection to the game and match. It checks the public fields again, drops stale or oversized frames and budgets pictures separately from the 60 ordinary commands per ten seconds. A busy phone skips samples. Each viewer can have three outstanding pictures. An acknowledgement frees capacity, with just the newest picture retained for catch-up. Room changes refresh the route, including after a socket change. A waking Worker restores it once. On wake the Worker resends the leader’s streaming flag, prompting a fresh snapshot even at rest. A paused room accepts one replacement if the picture is missing. When the leader is offline the TV waits for reconnection. Only the match-end picture joins the existing result write for the 20-second result window. No picture changes votes, standings or the other phone's socket.

For one viewer at 10 Hz allow about 600 incoming pictures, 600 small acknowledgements and 600 outgoing pictures a minute. A receive-only peer could remove steady Worker traffic on a direct path but needs another offer, ICE and recovery lifecycle, TURN when direct connectivity fails, and separate traffic per viewer. The existing room path keeps the phone's connection count fixed and requires no TV peer negotiation. Motion via video would add screen capture and encoding work and risk showing private UI. Sending only actions needs deterministic replay, clocks and resync on the TV. No battery, TURN usage or mobile-network measurements were made.

The TV reuses the seat components with controls disabled and the original throw pictograms. It holds the first seat's orientation and turns tall fields sideways. Browser transitions interpolate SVG positions over 100 ms while playing. Reduced motion uses discrete updates. Only the latest picture draws at the next animation frame. Acknowledgements wait for that frame. If the drawing throws, the TV falls back to room scores.

### Local measurements on 31 December 2026

The leader compares public fields at most ten times per playing second, ignoring simulation tick and hidden turn age. Countdown digits and visible clocks advance once per second. Positions and velocities on the tables round to 0.01 game units. Unchanged pictures cost zero bytes after the initial send, including during a pause. A new turn or a reconnect can still cause a send. No picture heartbeat runs.

The following rates use seeded local matches sampled every six ticks during play, including time spent aiming. Rolling rates count only samples in the roll stage. Figures include the leader’s three-byte prefix and JSON, excluding WebSocket overhead and acknowledgements. Captures replay these same matches in the TV renderer.

| Game | Bytes per playing minute | Bytes per rolling minute |
| --- | ---: | ---: |
| Mini Soccer | 337,974 | — |
| Air Hockey | 237,893 | — |
| Circuit Cars | 237,416 | — |
| Pool 8 | 696,246 | 920,477 |
| Carrom | 893,864 | 1,196,001 |
| Track Racers | 249,789 | — |
| Rock Paper Scissors | 27,852 | — |

Pilot Chromium measurements for two phones showed 50.0 ms mean intervals over 60 Mini Soccer snapshots per phone both with and without a TV. The 95th percentiles were 50/50 ms without and 50/51 ms with a TV. Median local relay delay was 1–4 ms. During actual browser shots, Pool 8 and Carrom extrapolated to 937,500 and 1,274,400 bytes per moving minute. Each sent one opening picture and no repeated idle pictures. CSS interpolates for up to 100 ms. Car transforms use matrices to take the short turn at angle boundaries.

Core 6,018, web 2,200, Worker 300 and protocol 19 passed. One combined pilot run passed all 84 cases (54 saved TV, 10 party, 9 group and 11 saved release). All eight audience cases passed again after correcting car interpolation. Theme inventory and four checks passed. Seven titles across five themes produced 695 report images and 35 covers. Production cold Chess was 101,467 compressed JS bytes against a limit of 102,400. No physical TV, battery, mobile network or human theme review.

CI pilot 52880932614 stopped at Dice Sheet 2 move 13. Both editions briefly enabled the dice before the roll effect ran. The view now derives the initial tumble from the current roll key. Two regression tests failed before the fix and passed afterward, checking the first render, 599 ms, 600 ms and reduced motion. Pair Flip and Dot Bloom already gate input during render. The shared browser helper now checks for exactly one enabled button and clicks it in the same browser callback. All three Worker board cases passed on the rebuilt pilot, including the move 13 hold. No remote CI rerun.

### Other 60 games

This inventory estimates the work still required. Declaration means a public field allow-list, fixed layout and score label should suffice. Check late-game size and secrecy before enabling each game. Small change means a new projection or drawing adjustment first. All 60 remain off.

| Other game | Fit | Reason |
| --- | --- | --- |
| snow-fight | Small change | Drop the thrower's pull and preview, keep the flight and both forts. |
| putt-shot | Small change | Keep the course and balls, omit unreleased shot previews. |
| cup-toss | Declaration | Both cup sets and the last landing are public. |
| bullseye-bow | Declaration | Both sights are available, along with arrows and totals. |
| critter-stack | Declaration | One stack and next piece for both players. |
| cannon-duel | Small change | Separate the flying shell and damage from the gunner's settings. |
| flick-soccer | Small change | Show the formation and ball without the held flick. |
| bamboo-slice | Declaration | Both cane rows and flight progress fit one view. |
| bag-toss | Declaration | Bags, totals and thrower share one board. |
| sling-puck | Small change | Exclude the held pull while keeping all puck positions. |
| mini-golf | Small change | Reuse the public course projection from Putt Shot. |
| wobble-stack | Declaration | Stack and active piece share one frame. |
| power-kick-golf | Small change | Omit charge and trajectory before release. |
| fleet-hunt | Score only | The seat contains a concealed fleet and incoming shots. |
| mystery-faces | Score only | Secret identity and elimination notes would expose the deduction. |
| animal-quiz | Score only | Private target and candidates have the same issue. |
| spot-kicks | Small change | Send only locks until the shot and save are revealed. |
| hammer-strike | Small change | Suppress the individual hit until both scores are public. |
| topping-memory | Score only | A public demo or build would give players a memory aid. |
| flip-runner | Small change | Pair the two wall and hazard views. |
| mole-pop | Small change | Each view contains only one player's moles. |
| fish-dash | Small change | Pair both scrolling obstacle fields and bound row data. |
| timber-tap | Small change | Need both branch sequences and chop counts. |
| block-hop | Declaration | Both pad states are present. |
| cab-dash | Small change | Pair both roads and vehicle positions. |
| wheelie | Declaration | Both bikes and the clock are present. |
| reel-race | Small change | Pair the two ponds and hooks. |
| castle-smash | Small change | Show both towers and incoming shots without held cannon inputs. |
| spike-flap | Small change | Pair each flight with its own obstacles. |
| flow-hoops | Declaration | The view has both tanks and the current target. |
| hoop-flap | Small change | Pair each ball and hoop. |
| road-dodge | Small change | Need both lanes, crash states and traffic rows. |
| stampede | Declaration | Runners and visible hazards are shared. |
| beat-match | Small change | Combine both note streams and streaks. |
| court-hop | Declaration | Both rackets, net, ball and server are present. |
| spinner-bowl | Declaration | Two spinners and one bowl radius. |
| tank-duel | Declaration | Both tanks and live shells share a field. |
| shield-fleet | Declaration | Shields, incoming balls and hits are public. |
| crab-volley | Declaration | Both crabs, ball and points share a court. |
| cop-and-robber | Declaration | Both movers, cone and coins are public. Label roles per leg. |
| rocket-barrage | Declaration | Both players, coin and active rockets are present. |
| frog-flies | Declaration | Both frogs and the fly share coordinates. |
| beetle-ball | Declaration | Ball, mites and both beetles share one arena. |
| crown-chase | Declaration | Both movers, crown and banked totals are visible. |
| rag-kick | Declaration | Two figures and the ball share a field. |
| cracking-ice | Declaration | Skaters and ice tiles share a board. |
| flip-wrestle | Declaration | Mat and both wrestlers are public. |
| splat-race | Small change | Pack the paint grid. The initial seat JSON alone is 16,123 bytes. |
| cheese-dash | Declaration | Mice, paws, cheese and scores are public. |
| spike-grid | Declaration | Both movers, stones and waves share a grid. |
| car-clash | Declaration | Both cars and the plank fit one frame. |
| brick-rally | Declaration | Both ends, bricks and balls are present. |
| table-tennis | Declaration | Shared table, ball, paddles and points. |
| bumper-arena | Declaration | Both bumpers and deck are visible. |
| pinball-duel | Declaration | One table with both ends and ball. |
| star-catcher | Declaration | Both players, holes and star are visible. |
| beach-ball | Declaration | Both players, clock and ball share the court. |
| hoops-duel | Declaration | Ball, players, baskets and shot clock are public. |
| blade-toss | Declaration | Both players, throws and points are visible. |
| ice-waddle | Declaration | Both players, fish and hole are present. |
