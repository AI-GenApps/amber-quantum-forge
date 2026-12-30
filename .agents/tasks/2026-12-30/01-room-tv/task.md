# Room TV

Status: approved 2026-12-30, steps 1 and 1b implemented, step 2 awaiting review. Screens: [screens.html](screens.html).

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
3. Bowling, Darts and Dice Sheet for 2-5 players. Their rules are two-seat (`p1`/`p2`) today.
4. Android TV app.
5. New games: Ludo (2-4), Housie (2-5), Crazy Eights (2-5).
6. New games: Quiz Night (2-5), Sketch & Guess (3-5).
7. Full TV layouts for the remaining groups, most played first.

## All 104 current games
| Group | Count | Games | TV treatment |
|---|---|---|---|
| Everyone plays | 2 | poker, snakes-ladders | Full layout, step 2 |
| Server board and dice | 10 | chess, checkers, backgammon, wall-dash, dot-bloom, dice-sheet, dice-sheet-2, shut-the-box, pair-flip, card-chase | Full layout. Chess and Checkers step 1, Dice Sheet step 3, rest step 7 |
| Phone-to-phone board | 7 | tic-tac-toe, four-in-a-row, super-tic-tac-toe, reversi, mancala, dots-and-boxes, bubble-nim | Full layout, step 7 |
| Turn-based aiming | 17 | snow-fight, putt-shot, cup-toss, bullseye-bow, critter-stack, dart-board, cannon-duel, flick-soccer, pool-8, bamboo-slice, bag-toss, sling-puck, mini-golf, ten-pin-bowling, carrom, wobble-stack, power-kick-golf | Full layout. Bowling and Darts step 3, rest step 7 |
| Secret choices | 7 | fleet-hunt, mystery-faces, animal-quiz, rock-paper-scissors, spot-kicks, hammer-strike, topping-memory | Public view, reveal at the end, step 7 |
| Side-by-side races | 16 | track-racers, flip-runner, mole-pop, fish-dash, timber-tap, block-hop, cab-dash, wheelie, reel-race, castle-smash, spike-flap, flow-hoops, hoop-flap, road-dodge, stampede, beat-match | Both lanes side by side for the audience, step 7 |
| Shared arena | 29 | air-hockey, court-hop, spinner-bowl, circuit-cars, tank-duel, shield-fleet, crab-volley, cop-and-robber, rocket-barrage, frog-flies, beetle-ball, crown-chase, rag-kick, cracking-ice, flip-wrestle, splat-race, cheese-dash, spike-grid, car-clash, brick-rally, table-tennis, bumper-arena, pinball-duel, star-catcher, mini-soccer, beach-ball, hoops-duel, blade-toss, ice-waddle | Audience view, step 7, Mini Soccer and Circuit Cars first |
| Quick reflex | 16 | palm-slap, shape-snap, tri-match, common-symbol, quick-shot, knife-toss, tug-of-war, sushi-snatch, gem-snatch, bow-rush, quick-math, gobble-gators, sumo-tap, hot-potato, cash-grab, fruit-slash | Score view only |

## Owner decisions (2026-12-30)
- Keep all five new games. Ludo is built inside Thumbfoolery rooms and its wins count in the room's scores.
- When only two can play, the winner stays and the next person in line comes in. The room owner can choose the two players instead.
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
