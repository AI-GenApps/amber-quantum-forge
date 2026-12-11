# M2 decisions (offline clocks and pass-and-play board turning)

Pending merge into .agents/games/chess/decisions-log.md, product.md and open-questions.md
(that folder was outside the M2 file ownership).

- Clock model lives in chess-core/src/clock.ts: pure and immutable, time injected, untimed = control null.
  The side to move starts on game start (white's clock runs from the first frame), increment is added after each
  move including a move made the instant before the flag, a move that lands after zero flags instead.
- Flag vs insufficient material: the flagging side loses unless the opponent cannot deliver mate. Opponent has no
  mating material when it has only a king, or only one minor piece / same coloured bishops while the flagged side has
  a bare king. Any pawn, rook or queen, two knights, opposite coloured bishops, or a minor piece against a flagged side
  that still has material (mate by cooperation exists) is a win on time. Result is 1/2-1/2 with reason timeout-draw.
- Presets: 1+0, 2+1, 3+2, 5+0, 10+0, 15+10, Custom (1-180 min, 0-60 s), No clock. Defaults: No clock vs AI, 10+0 pass.
- Pause stops the clocks and hides the board behind a Resume card (pass and play tool). The menu sheet also stops the
  clocks of timed games. A timed game goes to the background: it is paused, checkpointed and shows the Resume card.
- Persistence: GameInProgress gets clock (paused snapshot, never a running timestamp) and faceToFace; save schema v2.
  A reloaded timed game opens paused; time while the app was closed is not charged.
  v1 to v2: flipBoard set to true (the old false was only the default), game gets clock null and faceToFace false.
- Turn board to face player is the saved setting flipBoard (default true), switched on the pass setup screen and in
  Settings. Face to face is per game: board fixed, top panel rotated 180 degrees; it disables the turn toggle.
- Home Pass and play now opens the setup screen (route setup {mode: pass}); the game route carries time and faceToFace.
- PGN: pgn.ts and history.ts are outside M2 ownership, so withTimeControlTag in clock.ts inserts [TimeControl "600+0"]
  (or "-") and [Termination "time forfeit"] after the Result tag when a game is finished. History rows read the tags.
- Low time under 20 s turns the clock red; in the last 10 s the existing select sound ticks once a second (no new audio file).
