# Room TV screens

Captured 30 December 2026. A TV opens `/tv`, joins one room of 2 to 5 players and only watches. Plan and rules: `.agents/tasks/2026-12-30/01-room-tv/task.md`.

| Screens | Taken from |
|---|---|
| Connect, lobby, Chess, Poker table and showdown, Snakes & Ladders, Bowling, Darts and Dice Sheet while playing, phone Bowling turn | Live site |
| Checkers, Poker result, Snakes & Ladders result, score view, leave confirmation, phone Chess and Show on TV | Automated tests |
| Bowling, Darts and Dice Sheet results and their other phone screens | Automated tests |

To take new pictures, run `online-e2e/saved-tv.spec.ts` in `apps-games/two-player` with `TV_SHOTS` set to an output folder.

## Connecting

**Connect a TV**

![Connect a TV](tv/01-connect.png)

**Room lobby**

![Room lobby](tv/02-lobby.png)

**Leave confirmation**

![Leave confirmation](tv/leave-confirm.png)

**Phone: Show on TV**

![Phone: Show on TV](phone/show-on-tv.png)

## Chess

**Playing, with the last move highlighted**

![Playing, with the last move highlighted](tv/chess-playing.png)

**Result and who plays next**

![Result and who plays next](tv/chess-result.png)

**Phone: watching**

![Phone: watching](phone/chess-watching.png)

## Checkers

**Playing**

![Playing](tv/checkers-playing.png)

## Poker

**River: players' cards stay hidden**

![River: players' cards stay hidden](tv/poker-river.png)

**Showdown**

![Showdown](tv/poker-showdown.png)

**Result**

![Result](tv/poker-result.png)

## Snakes & Ladders

**Playing**

![Playing](tv/snakes-ladders-playing.png)

**Result**

![Result](tv/snakes-ladders-result.png)

## Ten Pin Bowling

**Playing**

![Playing](tv/ten-pin-bowling-playing.png)

**Result**

![Result](tv/ten-pin-bowling-result.png)

**Phone: your turn**

![Phone: your turn](phone/ten-pin-bowling-acting.png)

**Phone: someone else's turn**

![Phone: someone else's turn](phone/ten-pin-bowling-waiting.png)

## Dart Board

**Playing**

![Playing](tv/dart-board-playing.png)

**Result**

![Result](tv/dart-board-result.png)

**Phone: your turn**

![Phone: your turn](phone/dart-board-acting.png)

**Phone: someone else's turn**

![Phone: someone else's turn](phone/dart-board-waiting.png)

## Dice Sheet

**Playing**

![Playing](tv/dice-sheet-playing.png)

**Result**

![Result](tv/dice-sheet-result.png)

**Phone: your turn**

![Phone: your turn](phone/dice-sheet-acting.png)

**Phone: someone else's turn**

![Phone: someone else's turn](phone/dice-sheet-waiting.png)

## Games without their own TV screen yet

**Score view**

![Score view](tv/score-view.png)
