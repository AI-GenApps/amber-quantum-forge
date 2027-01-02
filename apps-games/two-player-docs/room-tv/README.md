# Room TV screens

A TV opens `/tv`, joins one room of 2 to 5 players and only watches. The TV examples below use local browser captures with test players, refreshed on 31 December 2026. Phone examples also include captures from the live site.

## Motion on the big screen

Dice, pawns, hearts and stars drift behind the room. Three keep moving during a live stream. Lobby avatars bob at different times and the Ready label pops in. The yellow card moves when play changes hands, then rises and falls gently until the next turn.

Chess pieces glide between consecutive positions. Gold marks the last move. In Ludo, a ring follows the last pawn and the die rocks after a roll. The winner’s badge and confetti stay for the result period. Draws get a lighter shower. With reduced motion enabled, the symbols and turn highlights stay still and confetti disappears.

To refresh the captures, run `bun run build:pilot` followed by `TV_SHOTS=/tmp/room-tv bunx playwright test -c online.config.ts saved-tv.spec.ts` in `apps-games/two-player`. Choose the TV frames from the output and keep the existing filenames. Use a synthetic pairing code for the QR picture.

## Connecting

**Connect a TV**<br>![Connect a TV](tv/01-connect.png)

**Room lobby**<br>![Room lobby](tv/02-lobby.png)

**Leave confirmation**<br>![Leave confirmation](tv/leave-confirm.png)

**Phone: Show on TV**<br>![Phone: Show on TV](phone/show-on-tv.png)

## Chess

**Playing, with the last move highlighted**<br>![Playing, with the last move highlighted](tv/chess-playing.png)

**Result and who plays next**<br>![Result and who plays next](tv/chess-result.png)

**Phone: watching**<br>![Phone: watching](phone/chess-watching.png)

## Checkers

**Playing**<br>![Playing](tv/checkers-playing.png)

## Poker

**River: players' cards stay hidden**<br>![River: players' cards stay hidden](tv/poker-river.png)

**Showdown**<br>![Showdown](tv/poker-showdown.png)

**Result**<br>![Result](tv/poker-result.png)

## Snakes & Ladders

**Playing**<br>![Playing](tv/snakes-ladders-playing.png)

**Result**<br>![Result](tv/snakes-ladders-result.png)

## Ten Pin Bowling

**Playing**<br>![Playing](tv/ten-pin-bowling-playing.png)

**Result**<br>![Result](tv/ten-pin-bowling-result.png)

**Phone: your turn**<br>![Phone: your turn](phone/ten-pin-bowling-acting.png)

**Phone: someone else's turn**<br>![Phone: someone else's turn](phone/ten-pin-bowling-waiting.png)

## Dart Board

**Playing**<br>![Playing](tv/dart-board-playing.png)

**Result**<br>![Result](tv/dart-board-result.png)

**Phone: your turn**<br>![Phone: your turn](phone/dart-board-acting.png)

**Phone: someone else's turn**<br>![Phone: someone else's turn](phone/dart-board-waiting.png)

## Dice Sheet

**Playing**<br>![Playing](tv/dice-sheet-playing.png)

**Result**<br>![Result](tv/dice-sheet-result.png)

**Phone: your turn**<br>![Phone: your turn](phone/dice-sheet-acting.png)

**Phone: someone else's turn**<br>![Phone: someone else's turn](phone/dice-sheet-waiting.png)

## Ludo

Two to four players race to bring all four pieces home. A fifth person can watch. The letters match each player to a yard. The last shared square leads into six separate private squares before home. The numbers distinguish pieces, and the buttons below the board let players choose between pieces on the same square. On the TV and on waiting phones, one player's stacked pieces show as a single piece with a count, such as D×3.

These captures come from local browser tests with a 1280×720 TV and 390×844 phones. The stacked pieces use a staged position with two pieces together for each player.

![Playing Ludo on TV](tv/ludo-playing.png)

![A capture earns another roll](tv/ludo-capture.png)

Each stack shows the player’s letter above the count, here A×2, B×2, C×2 and D×2.

![Two stacked pieces shown as A×2](tv/ludo-stack.png)

![Four pieces home and the winner](tv/ludo-result.png)

After 20 seconds the TV returns to the rematch lobby. The examples below and above come from separate local games. The opening player rotates. The host can choose Ludo again from the lobby to update the seats.

![Four returning players and one spectator](tv/ludo-rematch.png)

| Choosing a piece | Waiting for the other player |
|---|---|
| ![Acting phone](phone/ludo-acting.png) | ![Waiting phone](phone/ludo-waiting.png) |

### Artwork

Revision 1 uses original project vectors in `scripts/themes/ludo.ts` under the same terms as the game. The studio backgrounds frame two pawns, four yards and a die. Pop has tilted stickers, Rush has cut edges, Club has brass rings, Puff has rounded rims and Byte has stepped pawns. All five share the track geometry, marked safe cells, numbered pieces and die face so that phones match the TV. Review covers the initial roll, move choices, stacks, captures, reconnect and finish. Visual approval is pending.

For the five-theme report, build with `bun run build:themes` and run the TV test with `THEME_ROOMS=1` and `TV_SHOTS` set to an absolute directory. Use that directory as `THEME_ROOM_SHOTS` when running `GAME=ludo bun run themes:verify` to include the actual 360 and 390 wide boards.

## Housie

Two to five players each get a private ticket. Tap a called number to mark it. A dark stripe under a number means it was called and is still unmarked. You can still claim the prize. The first valid claim for Early Five or a completed line earns one point. Full House earns three points and ends the game. Highest score wins, with Full House breaking a tie.

Five test phones share the game with a watch-only TV. The TV shows the current number in gold, the previous five calls, all 90 squares, prize owners and the number of hits on each ticket.

![Five players following the calls](tv/housie-playing.png)

![Early Five claimed](tv/housie-claim.png)

![Final scores after Full House](tv/housie-result.png)

The phone confirms a successful claim or tells you another player got there first. The result names the Full House holder separately from the winner. If nobody claims Full House within 20 seconds of the last call, points decide the result and tied leaders draw.

| Private ticket | Prize claimed | Final result |
|---|---|---|
| ![Marking called numbers](phone/housie-playing.png) | ![Early Five awarded to this phone](phone/housie-claim.png) | ![Full House and unclaimed prizes](phone/housie-result.png) |

### Artwork

Revision 1 pairs a marked ticket with a numbered ball. The original vectors in `scripts/themes/housie.ts` use the project studio and share the game’s licensing terms. Pop uses a sticker, Rush a tilted card, Club a brass ball, Puff a soft rounded card and Byte a stepped ball. Each keeps the nine columns, marked numbers, available claims and prize owners in the same positions. Review covers the deal, calls, claims, reload, watching and final scores. Human visual approval is pending.

## Crazy Eights

Two to five players join a saved room. Each phone shows its own cards sorted by suit. Raised cards are playable. Match the top card by rank or suit, or play an eight to choose the next suit. Draw one to try that card alone or pass. Empty your hand to win. If the stock and spare discards run out and everyone passes, the lowest hand wins. Tied lowest hands draw.

The watch-only TV shows the top card, suit in force, stock count, last move and turn order. A draw changes the counts without showing the card. On the phone, Back cancels suit selection. If a move cannot be sent, the player sees a retry prompt. Large hands scroll vertically, with 44 px targets checked through 25 cards at 320 px. The phone pictures come from a five-player game on the live site, using test names. Hearts and Diamonds appear in red on TV.

![Crazy Eights in play](tv/crazy-eights-playing.png)

![Suit chosen after an eight](tv/crazy-eights-suit.png)

![Winner and remaining hand values](tv/crazy-eights-result.png)

| Playable cards | Choose a suit | Result |
|---|---|---|
| ![Private hand](phone/crazy-eights-playing.png) | ![Suit picker and back button](phone/crazy-eights-suit.png) | ![Final scores and rematch](phone/crazy-eights-result.png) |

### Artwork

Revision 1 uses two overlapping cards and a large eight. The editable vectors in `scripts/themes/eights.ts` use the project studio and share the game’s licensing terms. Pop has an outlined fan, Rush a diagonal sweep, Club a brass frame, Puff soft corners and Byte a stepped figure eight. All five reuse the shared Poker faces and portraits. Review covers the deal, raised and dimmed cards, drawn card, last card, suit selection, watching, reload and result. Suit names and symbols keep play readable without colour. Human visual approval is pending.

## Quiz Night

Two to five people play in a saved room. Each phone shows the full question and four choices, so the TV is optional. The first tap locks an answer. Until the reveal, other screens show only who has answered. At the reveal, the TV groups names under each choice and shows each player’s gain and total. Your phone marks the right answer with a check and a wrong pick with a cross. Players on equal points share a place.

To admit someone mid-game, open the game menu and check the number on their phone before choosing **Let them in**. They can watch the current game. **Play again** keeps the original seats. Choose another game and select Quiz Night again to include everyone online.

The game opens with four easy questions, followed by four medium and two hard. Each starts with a three-second category preview. If every seated phone is offline, the next preview waits until someone returns. Answer within 15 seconds for 500 points plus up to 500 more for speed. The reveal starts early when everyone online has answered and lasts five seconds. Tied leaders draw. The phone pictures come from a five-player game on the live site.

![Quiz Night question on TV](tv/quiz-night-question.png)

![Names grouped by choice and points awarded](tv/quiz-night-reveal.png)

![Final standings on TV](tv/quiz-night-result.png)

| Question | Reveal | Result |
|---|---|---|
| ![Four choices on a phone](phone/quiz-night-question.png) | ![Correct answer, points and place](phone/quiz-night-reveal.png) | ![Final scores and Play again](phone/quiz-night-result.png) |

### Artwork

Revision 1 uses an original question mark in a speech bubble. The editable vectors in `scripts/themes/quiz.ts` share the project studio and licensing terms. Pop uses a rounded speech balloon, Rush a slanted panel, Club a diamond, Puff a thought cloud and Byte stepped edges. The question, choices and standings keep the same positions across themes. Letter and shape identify each option alongside colour. Review includes the preview, answer lock, reveal, spectator and result states. Human visual approval is pending.

## Games without their own TV screen yet

**Score view**

This example shows the layout for games that still use room scores. Tic Tac Toe now has a [live board](#tic-tac-toe).

![Score view](tv/score-view.png)

## Sketch & Guess

Three to five players join a saved room. Everyone draws twice, with a different opener on replay. The artist has ten seconds to pick one of three words. The first is selected on timeout. Guessers have a minute and unlimited tries. The room reveals up to two letters at 30 and 15 seconds remaining for words with at least five letters. Wrong guesses and near misses stay private. A steady red timer marks the last ten seconds of drawing. Each blank stands for one letter. A wider gap separates words.

The 300 clues accept 481 spellings and names, including “cycle” for bicycle, “matka” for water pot and “signal” for traffic light. Case, accents, punctuation, spaces, hyphens and simple plurals do not affect scoring. For answers of five letters or more, a single insertion, deletion or substitution earns a private “Very close!” and no points.

A correct guess earns 500 points plus up to 500 for speed. The artist gets the average across all guessers, including misses, rounded to ten. The reveal lasts five seconds. If the artist disconnects for ten seconds the turn scores zero. The next turn waits for at least two players online. Tied leaders draw.

The phone and TV share a white square with a 1,024-unit grid. Choose a colour, brush or eraser, and use Undo to reverse a stroke or Clear. Each batch is stored separately from the room and discarded after reveal. Rejoining phones and the watch-only TV request the current drawing. The artist’s phone keeps queued strokes and edits during a brief reconnect while the drawing screen stays open. Reloading restores only what reached the room. The browser tests draw a sample sailboat each time, so the revealed clue can differ from the illustration.

![Sketch & Guess drawing and standings](tv/sketch-guess-drawing.png)

![Word and points at reveal](tv/sketch-guess-reveal.png)

![Tied leaders and final standings](tv/sketch-guess-result.png)

| Artist | Guesser | Reveal |
|---|---|---|
| ![Drawing tools](phone/sketch-guess-drawer.png) | ![Private guess input](phone/sketch-guess-guesser.png) | ![Points per player](phone/sketch-guess-reveal.png) |

### Artwork

Revision 1 uses an original pencil and looping stroke drawn in `scripts/themes/sketch.ts` with the project studio and the game’s licensing terms. Pop folds the paper corner, Rush angles the sheet, Club frames a straight page, Puff uses a round pad and Byte steps the edges. Named colours, brush sizes, the white paper and the solved check mark stay consistent across appearances. Human review is pending.

## Two players and a TV

These are local 1280×720 captures from two phones playing in a saved room. Up to three more people can watch. The yellow player card shows whose turn it is. The large numbers count rounds won, small boards won, discs, seeds stored or boxes. Room wins appear in the line-up. After a connection drops, the TV can catch up from the latest position.

### Tic Tac Toe
Gold outlines the last square. A line crosses the [winning three](tv/tic-tac-toe-result.png). The final board stays for up to 20 seconds, even after reloading the TV. The scores count rounds won, up to three wins or five rounds.
![Tic Tac Toe with four marks](tv/tic-tac-toe.png)

### Four in a Row
Red discs have dots and blue discs have rings. The latest drop has a gold rim. The winning run lights up at the end of each round.
![Four in a Row after ten drops](tv/four-in-a-row.png)

### Super Tic Tac Toe
A small gold outline marks the last move. The large gold frame and the words beside the board tell you where to play next. A large X or O marks a won board.
![Super Tic Tac Toe with a won board and the next board marked](tv/super-tic-tac-toe.png)

### Reversi
The gold square marks the new disc. Lighter outlines show which discs flipped. The player cards count discs.
![Reversi with the last move and flipped discs](tv/reversi.png)

### Mancala
Each pit shows seeds and a number. The stores sit at the ends. Gold marks the pit just emptied, and the TV calls out an extra turn.
![Mancala after a move that earns another turn](tv/mancala.png)

### Dots and Boxes
The newest line glows. An X or O identifies each completed box, and the player cards show the totals.
![Dots and Boxes with boxes claimed by both players](tv/dots-and-boxes.png)

### Bubble Nim
Gold rings show the bubbles just taken. The TV counts how many are left. Whoever takes the last bubble loses the round.
![Bubble Nim with the latest bubble marked](tv/bubble-nim.png)

## Boards from the room

Local 1280×720 captures from 31 December 2026 with two players and a watcher. The TV and watching phones use the same orientation. Look for a solid dot on red pieces and an open ring on blue pieces. Gold marks the latest play.
### Backgammon
The numbers beside the names count checkers borne off. The board shows pips, the bar, the roll and the dice left to play. Stacks over five show the total on the last checker. An empty bar has no checker.
![Backgammon with the last landing highlighted](tv/backgammon.png)
### Wall Dash
Each goal carries a name. The scores count steps along the shortest open route. Solid and striped walls belong to different players.
![Two pawns approaching each other between walls](tv/wall-dash.png)
### Dot Bloom
Count the round or pointed petals in a cell. Four petals burst into neighbouring cells. The scores count flowers.
![The two flower shapes after several bursts](tv/dot-bloom.png)
### Dice Sheet 2
Compare both columns across all eleven rows. A dash means the row is still open. Held dice have gold rims.
![Two scoresheets and a held die](tv/dice-sheet-2.png)
### Shut the Box
A slash marks a shut tile. The open tiles add up to each score. Lowest wins.
![Two rails and the sum of the roll](tv/shut-the-box.png)
### Pair Flip
Dots and rings mark claimed pairs. A mismatch stays visible until the next flip. The TV gets no faces for cards lying face down.
![Pair Flip with two cards outlined](tv/pair-flip.png)
### Card Chase
Follow the pawns around the track. The dot and ring beside the centre counts show how many pawns each player has brought home. The table shows the drawn card and up to three recent discards. Scores add up the progress of all three pawns.
![Card Chase with public cards and the deck count](tv/card-chase.png)

## Live phone games · local captures at 1280×720

These TV captures replay public frames from seeded local matches with test names. Leave TV stays beside the title. Unchanged boards send no repeated pictures.

| | | |
| --- | --- | --- |
| **Air Hockey**<br>Both goals and paddles share one rink. The counters show goals won across rounds.<br>![Air Hockey after two goals](tv/air-hockey.png) | **Mini Soccer**<br>Red attacks to the right. Follow the ball, both keepers, goals and time left.<br>![Mini Soccer](tv/mini-soccer.png) | **Circuit Cars**<br>The TV holds the track still and shows each driver's lap and the race clock.<br>![Circuit Cars](tv/circuit-cars.png) |
| **Pool 8**<br>The highlighted name has the shot. Each counter shows how many coloured balls remain. Aiming guides stay on the phone.<br>![Pool 8](tv/pool-8.png) | **Carrom**<br>Watch the striker, queen status and pucks left. The slider and aiming line stay on the phone.<br>![Carrom](tv/carrom.png) | **Track Racers**<br>Both cars run on the same oval. The outside and inside lanes stay in view.<br>![Track Racers](tv/track-racers.png) |
| **Rock Paper Scissors**<br>A check shows who has chosen. Both throws appear together at the reveal.<br>![Rock Paper Scissors](tv/rock-paper-scissors.png) |  |  |

## Shared boards and arenas · local captures at 1280×720

| | | |
| --- | --- | --- |
| Cup Toss<br>![Cup Toss](tv/cup-toss.png) | Bullseye Bow<br>![Bullseye Bow](tv/bullseye-bow.png) | Critter Stack<br>![Critter Stack](tv/critter-stack.png) |
| Bamboo Slice<br>![Bamboo Slice](tv/bamboo-slice.png) | Bag Toss<br>![Bag Toss](tv/bag-toss.png) | Wobble Stack<br>![Wobble Stack](tv/wobble-stack.png) |
| Block Hop<br>![Block Hop](tv/block-hop.png) | One-Wheel Wonder<br>![One-Wheel Wonder](tv/wheelie.png) | Flow Hoops<br>![Flow Hoops](tv/flow-hoops.png) |
| Boulder Leap<br>![Boulder Leap](tv/stampede.png) | Court Hop<br>![Court Hop](tv/court-hop.png) | Spinner Bowl<br>![Spinner Bowl](tv/spinner-bowl.png) |
| Tank Duel<br>![Tank Duel](tv/tank-duel.png) | Shield Fleet<br>![Shield Fleet](tv/shield-fleet.png) | Crab Volley<br>![Crab Volley](tv/crab-volley.png) |
| Cop and Robber<br>![Cop and Robber](tv/cop-and-robber.png) | Rocket Barrage<br>![Rocket Barrage](tv/rocket-barrage.png) | Frog Flies<br>![Frog Flies](tv/frog-flies.png) |
| Beetle Ball<br>![Beetle Ball](tv/beetle-ball.png) | Crown Chase<br>![Crown Chase](tv/crown-chase.png) | Rag Kick<br>![Rag Kick](tv/rag-kick.png) |
| Cracking Ice<br>![Cracking Ice](tv/cracking-ice.png) | Flip Wrestle<br>![Flip Wrestle](tv/flip-wrestle.png) | Cheese Dash<br>![Cheese Dash](tv/cheese-dash.png) |
| Spike Grid<br>![Spike Grid](tv/spike-grid.png) | Car Clash<br>![Car Clash](tv/car-clash.png) | Brick Rally<br>![Brick Rally](tv/brick-rally.png) |
| Table Tennis<br>![Table Tennis](tv/table-tennis.png) | Bumper Arena<br>![Bumper Arena](tv/bumper-arena.png) | Pinball Duel<br>![Pinball Duel](tv/pinball-duel.png) |
| Comet Swoop<br>![Comet Swoop](tv/star-catcher.png) | Otter Splash<br>![Otter Splash](tv/beach-ball.png) | Hoops Duel<br>![Hoops Duel](tv/hoops-duel.png) |
| Blade Toss<br>![Blade Toss](tv/blade-toss.png) | Ice Waddle<br>![Ice Waddle](tv/ice-waddle.png) |  |

## Races, shots and reveals · local captures at 1280×720

| | | |
| --- | --- | --- |
| Snow Fight<br>![Snow Fight](tv/snow-fight.png) | Putt Shot<br>![Putt Shot](tv/putt-shot.png) | Cliff Cannons<br>![Cliff Cannons](tv/cannon-duel.png) |
| Flick Soccer<br>![Flick Soccer](tv/flick-soccer.png) | Glacier Flick<br>![Glacier Flick](tv/sling-puck.png) | Mini Golf<br>![Mini Golf](tv/mini-golf.png) |
| Power Kick Golf<br>![Power Kick Golf](tv/power-kick-golf.png) | Spot Kicks<br>![Spot Kicks](tv/spot-kicks.png) | Hammer Strike<br>![Hammer Strike](tv/hammer-strike.png) |
| Flip Runner<br>![Flip Runner](tv/flip-runner.png) | Mole Pop<br>![Mole Pop](tv/mole-pop.png) | Fish Dash<br>![Fish Dash](tv/fish-dash.png) |
| Timber Tap<br>![Timber Tap](tv/timber-tap.png) | Cab Dash<br>![Cab Dash](tv/cab-dash.png) | Reel Race<br>![Reel Race](tv/reel-race.png) |
| Castle Smash<br>![Castle Smash](tv/castle-smash.png) | Spike Flap<br>![Spike Flap](tv/spike-flap.png) | Hoop Flap<br>![Hoop Flap](tv/hoop-flap.png) |
| Lane Swerve<br>![Lane Swerve](tv/road-dodge.png) | Beat Match<br>![Beat Match](tv/beat-match.png) | Splat Race<br>![Splat Race](tv/splat-race.png) |

## Impostor

Three to five people, one phone each. Everyone gets the same secret word except the impostor, who only learns that they are the impostor. Each round: look at the card, say one spoken clue in turn for two laps, vote, and reveal. A caught impostor picks the word from six. Four rounds, or five with five people.

A voter who found the impostor gets 1 point. A caught impostor who misses the word gives everyone else 1 more; one who names it gets 2. An impostor who gets away gets 3. Fewer than two votes voids the round.

Secrecy: only the server knows the words and who the impostor is. The TV gets the category, who is ready or has voted, and nothing else until the reveal. The word list is in one of English, Spanish or Brazilian Portuguese for the whole room; the host changes it on the ready panel or in Room settings, and each screen keeps its own interface language. No native speaker has checked the Spanish and Portuguese word lists.

Artwork: five speech bubbles in a ring, four with the same star and one with a question mark, drawn by `apps-games/two-player/scripts/themes/impostor.ts` for all five looks.

| Clues | Vote |
|---|---|
| ![Impostor clues](tv/impostor-clues.png) | ![Impostor vote](tv/impostor-vote.png) |

| Reveal | Result |
|---|---|
| ![Impostor reveal](tv/impostor-reveal.png) | ![Impostor result](tv/impostor-result.png) |

| Held card | Vote | Guess |
|---|---|---|
| ![Impostor card](phone/impostor-card.png) | ![Impostor vote on a phone](phone/impostor-vote.png) | ![Impostor guess](phone/impostor-guess.png) |

## Charades

Three to five people, one phone each. One player holds the card to see a secret word and acts it out; everyone else says guesses aloud. When someone gets it, the actor stops the clock and picks who. The guesser gets 2 points and the actor 1. The actor can change the word twice per turn and correct the pick during the reveal. Nine turns with three people, eight with four, ten with five.

Secrecy: only the server knows the words. Before the reveal, only the actor's phone receives the word. The TV gets the category, who is acting and the time, never the word, its length or a hint. A changed word is never sent to anyone else. The words are in one of English, Spanish or Brazilian Portuguese for the whole room. No native speaker has checked the Spanish and Portuguese word lists.

Artwork: two open hands around an empty speech bubble with three motion lines, drawn by `apps-games/two-player/scripts/themes/charades.ts` for all five looks.

| Acting | Reveal | Result |
|---|---|---|
| ![Charades acting](tv/charades-acting.png) | ![Charades reveal](tv/charades-reveal.png) | ![Charades result](tv/charades-result.png) |

| Actor | Who got it | Guesser |
|---|---|---|
| ![Charades actor](phone/charades-actor.png) | ![Charades pick](phone/charades-credit.png) | ![Charades guesser](phone/charades-guesser.png) |
