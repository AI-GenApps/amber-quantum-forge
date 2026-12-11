# Chess — economy and progression

There is **no currency** in Chess: no coins, no hint tokens, no purchases. Hints are free and cost
stars. Everything below is a number the code and the tests share (a test in task 03 asserts that this
file and the constants agree).

## Stars (puzzles)

| Hints used on a puzzle | Stars |
|---|---|
| 0 | 3 |
| 1 | 2 |
| 2 or more (or "Show solution") | 1 |

The best result per puzzle counts. A solve is required to earn any star; an unsolved puzzle has 0.
Wrong moves do not cost stars. Maximum total: 60 puzzles x 3 = **180 stars**. Only the 60 campaign
puzzles add to the total; daily and archive replays never do.

## Chapter unlocks

| Chapter | Name | Puzzles | Unlock (total stars) | Cumulative maximum before it |
|---|---|---|---|---|
| 1 | Checkmate in One | 15 | open | 0 |
| 2 | Forks and Pins | 15 | 24 | 45 |
| 3 | Checkmate in Two | 15 | 60 | 90 |
| 4 | Endgames | 15 | 105 | 135 |

All 15 puzzles of an unlocked chapter are open. A locked chapter card shows the missing star count.
Chapters stay unlocked once reached.

## Cosmetics (unlock with total stars, never sold)

| Kind | Name | Stars |
|---|---|---|
| Board theme | Walnut and Ivory (default) | 0 |
| Board theme | Felt and Parchment | 12 |
| Board theme | Slate and Brass | 36 |
| Board theme | Midnight Study | 72 |
| Piece set | Ivory and Ebony (default) | 0 |
| Piece set | Boxwood and Rosewood | 24 |
| Piece set | Brass and Ink | 48 |
| Piece set | Glass | 96 |

A "high contrast" board and piece palette is an accessibility setting, available from the start.

## Local rating (Elo)

Rating is local to the device and only measures play against the five AI personas.

| Item | Value |
|---|---|
| Starting rating | 800 |
| Formula | `R' = R + K x (S - E)`, `E = 1 / (1 + 10^((Ropp - R) / 400))`, S = 1, 0.5, 0 |
| K | 32 for the first 20 rated games, 20 afterwards |
| Floor | 100 (never lower) |
| Opponent ratings | Pip 600, Odette 1000, Ravi 1350, Ingrid 1700, Cordelia 2000 (display strengths, fixed) |
| Rated game | Against the AI, no hint used, no takeback used |
| Casual game | Any hint or takeback, Pass-and-Play: no rating change, still counted in win/draw/loss for AI games |
| Resign | Loss (S = 0). Agreed draw: S = 0.5 |
| Rounding | Rating stored as an integer, rounded half away from zero after each game |
| Peak | Peak rating is stored and shown in Statistics |

## Statistics

Win, draw and loss per difficulty; games played; longest game; fastest win (moves); puzzles solved and
stars per chapter; best puzzle time per puzzle; dailies solved; archive solves; current and longest
streak; medallions earned.

## Daily streak

| Rule | Value |
|---|---|
| Streak day | Solving that local date's daily puzzle on that date |
| Archive solves | Never change the streak |
| Freeze | 1 per ISO week (Monday start), cap 1 stored, spent automatically on exactly one missed day; two or more missed days reset the streak to 0 |
| Streak medallions | 3 days Pawn, 7 Knight, 14 Bishop, 30 Rook, 60 Queen, 100 King; each earned once, shown on the Daily screen and in Statistics |
| Time zone | The device local date; changing the clock backwards never lowers a streak and never re-awards a medallion |

## Not in v1

Currency, tokens, ads, in-app purchases, accounts, leaderboards, online play, cloud save, push
notifications and any network call.
