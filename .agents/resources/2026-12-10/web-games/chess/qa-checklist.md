# Chess owner browser QA checklist

No agent opened a browser, device or simulator for this epic (owner decision 3). This is the one human
pass that remains. Everything below is specific to Chess: five opponents (Pip, Odette, Ravi, Ingrid,
Cordelia), 60 puzzles in four chapters, a daily puzzle with a streak, local Elo, four board themes and
four piece sets. Tick a box only after you saw it with your own eyes (or heard it).

## Setup

- Dev server: `bun run --filter '@web-games/chess' dev` (port 4017). The `?qa=` helper below only exists
  in this dev server.
- Production check: `bun run --filter '@web-games/chess' build`, then `bun run --filter '@web-games/chess' preview`
  (port 4017). The helper is absent there, and that is correct.
- Sizes to test: 360x740, 390x844, and a desktop window narrowed to 390 px. Browsers: Chrome and Safari.
  Later: a real Android phone and a real iPhone with the Capacitor projects (`bun run cap:sync` in
  `apps-games/chess`, then open `android/` in Android Studio and `ios/App` in Xcode).
- A clean slate at any time: open `http://localhost:4017/?qa=reset:1`.

### The dev `?qa=` helper

Comma separated, applied once at boot, saved to the normal save:

| Key | Effect |
|---|---|
| `reset:1` | Wipes the save first (the welcome flow returns) |
| `stars:N` | Gives exactly N puzzle stars (0 to 180) in puzzle order, and unlocks chapters and themes for N |
| `rating:N` | Sets the rating (100 to 3000); the peak follows if higher |
| `streak:N` | Sets a daily streak of N that continues today (last solve yesterday) and awards the medallions below N |
| `onboarded:1` or `onboarded:0` | Marks the welcome flow done or not done |
| `fen:<fen with _ for spaces>` | Saves a pass-and-play game in progress from that position; press Continue game on Home |

Examples: `?qa=reset:1,onboarded:1,stars:105,rating:1400,streak:6` and
`?qa=onboarded:1,fen:7k/8/5K2/8/8/8/6Q1/8_w_-_-_0_1`.

## 1. First run

- [ ] `?qa=reset:1` shows the welcome card: "Welcome to Chess", with Start playing, Show me how and Skip.
- [ ] Show me how: step 1 "Move a piece" (a rook to a highlighted square) works, then step 2 "Give checkmate"
      (a back-rank mate in one) works. Wrong moves are refused.
- [ ] Skip works from every step and lands on Home.
- [ ] Reload: the welcome flow never repeats. Settings has a "Show the welcome screen again" row that replays it.

## 2. Board feel

- [ ] Tap-tap works (select a piece, tap a target) and drag works with mouse and touch.
- [ ] Legal-move dots show on selecting a piece; the last move is marked; a king in check has a ring; the
      flip button turns the board; coordinates are readable on all four board themes.
- [ ] Castling both sides: play `e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6 Nc3 Be6 Bg5 Qd7 Qd2 O-O-O` in Pass and play
      (tap the king, or drag it two squares, or tap your own rook).
- [ ] En passant: `e4 a6 e5 d5 exd6` removes the d5 pawn.
- [ ] Promotion: `h4 g5 hxg5 h6 gxh6 Bg7 hxg7 Nf6 gxh8=Q+` shows the promotion picker (queen, rook, bishop,
      knight) on the last move, and Settings "Promote to queen automatically" skips the picker.
- [ ] No accidental page scroll or pull-to-refresh while dragging a piece on a phone.
- [ ] Keyboard (desktop): Tab reaches the board and the controls; arrow keys move the focus on the board and
      Enter or Space selects and moves; on the game screen U is undo, H is hint, F flips the board and Escape
      opens the menu.

## 3. Rules and endings

Use Pass and play from Home, or the `fen:` helper then Continue game. Each line states the position and the
moves; the game must end by itself with the right result line.

- [ ] Checkmate, fool's mate: `f3 e5 g4 Qh4#` ends "Black wins by checkmate".
- [ ] Checkmate, scholar's mate: `e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#` ends "White wins by checkmate".
- [ ] Threefold repetition: `Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8` ends "Draw by repetition" on the last move.
- [ ] Stalemate, from the start: `e3 a5 Qh5 Ra6 Qxa5 h5 Qxc7 Rah6 h4 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6 Qe6`
      ends "Draw by stalemate".
- [ ] Stalemate, from a position: `?qa=onboarded:1,fen:7k/8/5K2/8/8/8/6Q1/8_w_-_-_0_1`, Continue game, play `Qg6`:
      "Draw by stalemate". The same position with `Qg7#` is "White wins by checkmate".
- [ ] 50-move rule: `?qa=onboarded:1,fen:7k/8/8/8/8/8/R7/K7_w_-_-_99_80`, Continue game, play `Rb2`:
      "Draw by the fifty move rule".
- [ ] Insufficient material: `?qa=onboarded:1,fen:7k/8/8/8/2B5/8/4n3/K7_w_-_-_0_1`, Continue game, play `Bxe2`:
      "Draw by insufficient material".
- [ ] Every ending shows the result sheet with New game, Rematch and Share game, and the finished game is in History.

## 4. Play the computer

- [ ] Setup lists five opponents with their tier and strength: Pip Marlowe (Novice, 600), Odette Vance (Club,
      1000), Ravi Okafor (Tactician, 1350), Ingrid Solheim (Candidate, 1700), Dame Cordelia Hart (Master, 2000),
      and Play as White, Black or Random.
- [ ] Play a few moves against each: every move is legal; Pip blunders pieces, Odette attacks early, Ravi is
      tidy, Ingrid punishes loose pieces, Cordelia is hard. Cordelia answers in about a second or less on a phone
      (if it takes more than about 2 s, note the device).
- [ ] A fresh game is "Rated game". Hint (3 per game, button shows how many are left) or Undo (unlimited) turns
      it into "Casual game", and the result sheet says "Casual game, no rating change".
- [ ] Resign asks first and counts as a loss. Offer draw says "Too early for a draw" before move 30; later the
      computer accepts only when it is not better.
- [ ] Autosave: make three moves, reload the page: Home shows Continue game and the position is intact,
      including hints used. Save and quit from the pause sheet does the same.
- [ ] Playing as Black: the computer makes the first move without a tap.

## 5. Pass and play

- [ ] With "Flip board in pass and play" on, the board turns after every move; with it off it stays.
- [ ] The turn banner names the side to move and a check message appears.
- [ ] A finished pass-and-play game never changes the rating and appears in History as "Pass and play".

## 6. Puzzles

- [ ] `?qa=reset:1,onboarded:1`: only "Checkmate in One" is open; the other three chapters show how many
      stars they still need. Chapters unlock at 24 / 60 / 105 stars (maximum 180).
- [ ] Wrong move: the piece slides back, "Not quite, try again", and no star is lost.
- [ ] Stars: solve with 0 hints = 3 stars, with 1 hint = 2, with 2 hints or Show solution = 1. The first hint
      highlights a piece, the second shows the arrow. Show solution plays the line step by step.
- [ ] Chapter unlocks: `?qa=reset:1,onboarded:1,stars:21` then earn 3 stars: chapter 2 "Forks and Pins" unlocks
      at 24. Likewise `stars:57` to 60 unlocks "Checkmate in Two", and `stars:102` to 105 unlocks "Endgames".
- [ ] Try each chapter: mate in one, forks and pins, mate in two (the computer replies), endgames (win material,
      promote, stalemate or draw goals are stated in the goal line).
- [ ] Next puzzle after a solve, Try again after a failure, and the best time shows on the list.

## 7. Daily puzzle

- [ ] Home and Daily show today's puzzle and the theme. The chapter follows the weekday: Monday Checkmate in One,
      Tuesday Forks and Pins, Wednesday Checkmate in Two, Thursday Forks and Pins, Friday Checkmate in Two,
      Saturday and Sunday Endgames. Change the device date to cover Monday to Sunday.
- [ ] Solve today: the streak becomes 1 ("1 day streak"). Solve it again: it does not count twice.
- [ ] `?qa=reset:1,onboarded:1,streak:2` then solve today: streak 3 and a Pawn medallion; `streak:6` gives the
      Knight medallion at 7; 14 Bishop, 30 Rook (set `streak:13` and `streak:29`).
- [ ] Streak freeze: skip exactly one day (device date forward two days) and solve: the streak continues and the
      freeze is spent ("Streak freeze used this week"); skipping two days resets it to 1.
- [ ] Archive lists the last 30 days with solved and unsolved marks; an archive solve never changes the streak.
- [ ] Share result text has the date, stars, time, the goal line and the streak, and never a move or the solution.

## 8. Rating and statistics

- [ ] New players start at 800 (Statistics > Rating). Expected change from 800: a win over Pip +8, a loss -24;
      over Odette +24 or -8; over Ravi +31 or -1; over Ingrid or Cordelia +32 or 0 (a loss never goes under 100).
      `?qa=rating:1400` jumps the start point.
- [ ] A game with a hint or a takeback leaves the rating unchanged but still counts in wins, draws and losses
      per opponent.
- [ ] Statistics shows rating and peak, per-opponent wins, draws and losses, the longest game, the fastest win,
      stars per chapter, best puzzle times, dailies solved, streak and medallions.
- [ ] History lists up to 30 games; Replay steps first, previous, next and last; Share game gives the PGN; the
      PGN opens in any chess app.

## 9. Cosmetics

- [ ] Board themes unlock at 0 / 12 / 36 / 72 stars: Walnut and Ivory, Felt and Parchment, Slate and Brass,
      Midnight Study. Piece sets at 0 / 24 / 48 / 96: Ivory and Ebony, Boxwood and Rosewood, Brass and Ink, Glass.
      Use `?qa=stars:N` to cross each threshold, and see a locked choice say how many stars it needs.
- [ ] A chosen theme and set apply on the game, puzzle, daily, replay, how-to and onboarding boards.
- [ ] Judge the look of all four piece sets on all four boards (open question Q11).

## 10. Settings

- [ ] Sound effects, Music, Haptics (on a phone), Reduce motion, High contrast, Show legal moves, Show coordinates,
      Flip board in pass and play, Confirm each move, Promote to queen automatically: each toggle works at once and
      survives a reload.
- [ ] Reduce motion: pieces jump instead of sliding and nothing pulses.
- [ ] High contrast: text, board and pieces are clearly stronger and the outlines are thicker.
- [ ] Reset progress needs two steps, then returns the rating to 800, clears stars, streak and history.

## 11. Look

- [ ] Every heading and number is Fraunces; body text, buttons and the move list are Inter. Nothing falls back
      to a system font (check with the browser inspector if anything looks off).
- [ ] Contrast is readable on every board theme and in high contrast; look at the coordinates and the marks.
- [ ] Backdrops and portraits per screen: all 13 art slots are code-drawn placeholders in v1 (key art, four
      backdrops, five portraits, the daily medallion, the icon and the feature graphic). Note which ones look
      too plain to ship, to brief the art track again.
- [ ] Nothing is cut off or overlapping at 130 percent text size, and on the narrowest phone width (a 360 px wide window).

## 12. Audio and lifecycle

- [ ] Every sound plays once at the right moment: select, move, capture, check, castle, promote, illegal, button,
      sheet, win, lose, draw, puzzle solved, puzzle wrong, star, unlock, and the calm music loop. Name any file
      you want swapped (open question Q12; the `lose` and `draw` jingles are the likeliest).
- [ ] Nothing plays when Sound effects and Music are off; music starts after the first tap.
- [ ] Leave mid-game and come back (switch tabs or apps): the game is where you left it.
- [ ] Kill the app and reopen it: the game in progress, the rating, stars and streak are intact.
- [ ] Airplane mode changes nothing: Chess works offline and never shows a network error.
- [ ] Android back button (device): closes sheets first, then goes back a screen, then asks "Leave Chess?" on Home.

## 13. Store screenshots (owner step)

- [ ] Capture portrait screenshots at 1080x1920 or larger of: Home, Game, Puzzle, Daily, Statistics (the five in
      `.agents/games/chess/store-listing.md`), using `?qa=` to set up a good-looking state (for example
      `?qa=onboarded:1,stars:105,rating:1400,streak:6`).
- [ ] Store the files under `.agents/resources/2026-12-10/web-games/chess/screenshots/` and record the Q1 store
      name decision before submitting.
