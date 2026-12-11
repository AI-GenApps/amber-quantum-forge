# Chess — content plan (v1, complete)

This is the complete named list of v1 content. Task 02 ships exactly this volume; the art briefs for
the art generator are derived from it. A change here is a decision: log it in `decisions-log.md`.

Totals: **4 chapters, 60 puzzles (4 x 15), 5 AI personas, 20 opening-book lines, 4 daily symmetries
(240 daily variants), 7 weekday daily tiers, 30-day archive, 6 streak medallions, 4 board themes,
4 piece sets, 6 how-to-play pages, 13 art slots.** Categories this game does not have (customers,
cases, lore entries) are listed at the end as not applicable so nothing is silently missing.

## 1. Puzzle authoring and proof rules

Puzzles are authored as typed data (`{ id, chapter, title, theme, fen, side, objective, solution }`)
in `chess-core/src/content/`. There is no third-party dataset: every position is written for this game.
The validator (task 02) proves each puzzle with the engine from task 01:

- The FEN is legal (one king each, side not to move not in check), has **no castling rights** (so the
  daily mirror symmetry is always legal) and is not already terminal.
- The objective is a **forced** result for the side to move against every defence, by exhaustive
  search within the stated horizon: `mate-in-n`, `win-material-in-n` (net gain at least the stated
  centipawns), `promote-in-n`, `stalemate-in-n` / `draw-in-n` (draw by rule), counted in the solver's
  own moves.
- The authored `solution` line is legal move by move and is one of the forced lines; the first move
  of the line is the **unique** objective-keeping first move for mate and promote puzzles (alternate
  first moves are listed in `alternates` when the proof finds more, for material puzzles).
- Difficulty band 1 to 5 per chapter (three puzzles per band, in order); non-decreasing within the
  chapter, with the solver search effort (nodes to prove) as a tie-break.
- If a position cannot be proven within its horizon, task 02 replaces it with another position of the
  **same theme and slot** and records the substitution in `decisions-log.md`. The title list below is
  the contract; the FEN is not.

## 2. Chapters

| # | Chapter | Backdrop slot | Mood | Unlock |
|---|---|---|---|---|
| 1 | Checkmate in One | `backdrop-library` | Quiet reading room, warm lamps, leather and brass | open |
| 2 | Forks and Pins | `backdrop-library` | Same room, darker, a chess club evening | 24 stars |
| 3 | Checkmate in Two | `backdrop-tournament` | A hushed tournament hall, rows of tables | 60 stars |
| 4 | Endgames | `backdrop-tournament` | The hall late at night, one lit board | 105 stars |

Chapter blurbs (chapter cards, at most 90 characters):

- Checkmate in One: "Spot the finishing move: one move, one checkmate."
- Forks and Pins: "Win material with forks, pins, skewers and discovered attacks."
- Checkmate in Two: "Plan a forcing move, then deliver mate on the next."
- Endgames: "Convert pawns, build bridges and save lost games with a stalemate trick."

## 3. The 60 puzzles

`W` and `B` mean the side to move (the solver). Band is the difficulty band 1 to 5.

### Chapter 1: Checkmate in One (objective `mate-in-1`)

| ID | Title | Pattern | Side | Band |
|---|---|---|---|---|
| c1-01 | Back-rank mate | Rook mates on the first rank behind unmoved pawns | W | 1 |
| c1-02 | Scholar's mate finish | Queen takes f7, supported by the bishop | W | 1 |
| c1-03 | Fool's mate | Queen mates on h4 after the f and g pawns moved | B | 1 |
| c1-04 | Ladder finish | Second rook delivers the last rank of a ladder | B | 2 |
| c1-05 | Kiss of death | Queen mates next to the king, protected by a piece | W | 2 |
| c1-06 | Hook mate | Rook, knight and pawn box the king in | B | 2 |
| c1-07 | Anderssen's mate | Rook mates on the edge, supported by a pawn | W | 3 |
| c1-08 | Arabian mate | Rook and knight trap the king in the corner | B | 3 |
| c1-09 | Epaulette mate | Queen mates; the king's own rooks block both sides | W | 3 |
| c1-10 | Smothered mate | Knight mates a king boxed in by its own pieces | B | 4 |
| c1-11 | Discovered-check mate | A move uncovers a check that cannot be parried | W | 4 |
| c1-12 | Double-check mate | Two pieces give check at once | B | 4 |
| c1-13 | Promotion mate | A pawn promotes with checkmate | W | 5 |
| c1-14 | En passant mate | Capturing en passant gives mate | B | 5 |
| c1-15 | Under-promotion mate | Promote to a knight, because a queen would stalemate or fail | W | 5 |

### Chapter 2: Forks and Pins (objective `win-material-in-n`, n = 1 to 2 solver moves)

| ID | Title | Pattern | Min gain (cp) | Side | Band |
|---|---|---|---|---|---|
| c2-01 | Pawn fork | A pawn move attacks two pieces | 300 | W | 1 |
| c2-02 | Knight fork, king and rook | A knight checks the king and attacks a rook | 500 | B | 1 |
| c2-03 | Bishop fork | A bishop attacks a rook and a knight | 300 | W | 1 |
| c2-04 | Absolute pin | A pinned knight in front of the king falls | 300 | B | 2 |
| c2-05 | Bishop skewer | A bishop checks along a diagonal and wins the queen behind | 800 | B | 2 |
| c2-06 | Royal fork | A knight forks king and queen | 800 | W | 2 |
| c2-07 | Queen fork | A queen attacks king and rook at once | 500 | B | 3 |
| c2-08 | Relative pin | A pinned piece shields the queen; the pin wins it | 600 | W | 3 |
| c2-09 | Pile on the pin | Attack the pinned piece again until it falls | 300 | B | 3 |
| c2-10 | Discovered attack | Moving one piece unleashes an attack on the queen | 800 | W | 4 |
| c2-11 | Remove the defender | Capture the only guard, then take the target | 300 | B | 4 |
| c2-12 | Fork after a check | A check forces the reply, then a fork follows | 500 | W | 4 |
| c2-13 | Check and capture | A single move gives check and attacks a loose piece | 500 | B | 5 |
| c2-14 | Pin, then fork | Two accurate moves: pin first, then fork | 300 | W | 5 |
| c2-15 | The in-between move | A zwischenzug check wins material before recapturing | 300 | B | 5 |

### Chapter 3: Checkmate in Two (objective `mate-in-2`)

| ID | Title | Pattern | Side | Band |
|---|---|---|---|---|
| c3-01 | Queen sacrifice on the back rank | Sacrifice the queen, mate with a rook | W | 1 |
| c3-02 | Quiet move, deadly threat | A waiting move leaves no defence to mate | B | 1 |
| c3-03 | Rook lift battery | Lift the rook, mate with the queen behind it | W | 1 |
| c3-04 | Two-rook lawnmower | Rooks sweep two ranks in turn | B | 2 |
| c3-05 | Deflect the guard | Drag the defender away, then mate | W | 2 |
| c3-06 | Bishop pair net | Two bishops cover every escape | B | 2 |
| c3-07 | Check, check, mate | Two forcing checks end in mate | W | 3 |
| c3-08 | Knight smother in two | Check first, then the smothered mate | B | 3 |
| c3-09 | Pawn sacrifice opens the file | A pawn offer opens the line for the rook | W | 3 |
| c3-10 | Rook sacrifice on the file | Give a rook to pull the king onto the file | B | 4 |
| c3-11 | Pin the defender | Pin the piece that guards the mating square | W | 4 |
| c3-12 | Promotion threat | A promotion threat forces a reply, then mate | B | 4 |
| c3-13 | Decoy the king | Force the king to a square where it is mated | W | 5 |
| c3-14 | Corner trap | Queen and rook close the corner | B | 5 |
| c3-15 | Queen and knight net | The knight takes the last flight square | W | 5 |

### Chapter 4: Endgames (mixed objectives, horizon at most 6 solver moves)

| ID | Title | Objective | Theme | Side | Band |
|---|---|---|---|---|---|
| c4-01 | Rule of the square | `promote-in-4` | The king cannot catch the runner | W | 1 |
| c4-02 | Escort the pawn | `promote-in-5` | King and pawn advance together | B | 1 |
| c4-03 | Pawn race | `promote-in-4` | Queen first, with check | W | 1 |
| c4-04 | Cut off the king | `promote-in-5` | A rook fences the enemy king | B | 2 |
| c4-05 | Three against three | `promote-in-4` | Breakthrough pawn sacrifice | W | 2 |
| c4-06 | Skewer after promotion | `win-material-in-4` (400) | New queen skewers king and rook | B | 2 |
| c4-07 | Lucena, build the bridge | `promote-in-4` | Rook shelters the king from checks | W | 3 |
| c4-08 | Outflank the king | `promote-in-5` | Gain a tempo with a side step | B | 3 |
| c4-09 | Queen sacrifice stalemate | `draw-in-3` | Give the queen to force a stalemate | W | 3 |
| c4-10 | Corner stalemate | `draw-in-3` | The lone king is stuck in the corner | B | 4 |
| c4-11 | Perpetual check | `draw-in-4` | A checking cycle saves the game | W | 4 |
| c4-12 | Underpromotion avoids stalemate | `mate-in-2` | Promote to a rook, not a queen | B | 4 |
| c4-13 | Wrong-corner bishop | `draw-in-4` | Bishop and rook pawn on the wrong colour | W | 5 |
| c4-14 | Dead draw | `draw-in-3` | Trade into insufficient material | B | 5 |
| c4-15 | Knight outside the square | `win-material-in-4` (100) | Stop the pawn with a fork on the way | W | 5 |

## 4. AI opponents (5 personas)

Bust portraits, fictional characters (not real players). Engine: negamax alpha-beta with piece-square
tables, MVV-LVA move ordering, a node budget (never a clock, so results are reproducible), a seeded
PRNG for noise and tie-breaks. Piece values P 100, N 320, B 330, R 500, Q 900.

| Persona | Tier | Display strength | Max depth | Quiescence | Extras | Root noise (cp) | Pick among moves within (cp) | Node budget | Book plies |
|---|---|---|---|---|---|---|---|---|---|
| Pip Marlowe, the park regular | Novice | 600 | 1 | off | none | 150 | 200 | 500 | 4 |
| Odette Vance, the club player | Club | 1000 | 2 | captures, depth 2 | killer moves | 60 | 80 | 5,000 | 6 |
| Ravi Okafor, the tactician | Tactician | 1350 | 3 | captures | killers, check extension | 25 | 30 | 40,000 | 8 |
| Ingrid Solheim, the candidate | Candidate | 1700 | 4 | captures | killers, history, iterative deepening | 8 | 10 | 200,000 | 10 |
| Dame Cordelia Hart, the master | Master | 2000 | 5 | captures | all of the above, transposition table, mobility and king-safety evaluation | 0 | 0 | 600,000 | full |

Display strengths are the local calibration targets, not official ratings. Task 01 records a
self-play round-robin and requires each tier to beat the one below it (at least 60% of 20 games,
colours alternated); the measured scores go to `decisions-log.md`.

Persona lines (one per persona, shown on the setup carousel, at most 90 characters):

- Pip: "Loves a quick attack and forgets to look behind."
- Odette: "Solid and patient. Punishes a hanging piece."
- Ravi: "Sees forks and pins two moves before you do."
- Ingrid: "Calculates deeper than most and rarely blunders."
- Cordelia: "Plays the book, then plays the board. Hard to beat."

### Opening books (20 lines, SAN, all legal; validated by a test)

The book is the union of these lines as a move tree. The AI uses the book while the position follows
a line and the persona's `Book plies` has not been reached; among several book moves it picks with the
seeded PRNG. Lines are in `chess-core/src/content/books.ts`.

| ID | Name | Line (SAN) |
|---|---|---|
| W1 | Italian Game | 1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 a6 |
| W2 | Ruy Lopez | 1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Ba4 Nf6 5.O-O Be7 |
| W3 | Queen's Gambit Declined | 1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Bg5 Be7 5.e3 O-O |
| W4 | London System | 1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Bd6 5.Bg3 O-O |
| W5 | English Opening | 1.c4 e5 2.Nc3 Nf6 3.Nf3 Nc6 4.g3 d5 5.cxd5 Nxd5 |
| W6 | Scotch Game | 1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Nxd4 Nf6 5.Nxc6 bxc6 6.e5 Qe7 |
| W7 | Reti Opening | 1.Nf3 d5 2.g3 Nf6 3.Bg2 e6 4.O-O Be7 5.d3 O-O |
| W8 | Vienna Game | 1.e4 e5 2.Nc3 Nf6 3.f4 d5 4.fxe5 Nxe4 5.Nf3 Be7 |
| B1 | Sicilian, Najdorf | 1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6 |
| B2 | French Defence | 1.e4 e6 2.d4 d5 3.Nc3 Nf6 4.Bg5 Be7 5.e5 Nfd7 |
| B3 | Caro-Kann Defence | 1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 |
| B4 | King's Indian Defence | 1.d4 Nf6 2.c4 g6 3.Nc3 Bg7 4.e4 d6 5.Nf3 O-O |
| B5 | Slav Defence | 1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5 |
| B6 | Nimzo-Indian Defence | 1.d4 Nf6 2.c4 e6 3.Nc3 Bb4 4.e3 O-O 5.Bd3 d5 |
| B7 | Petroff Defence | 1.e4 e5 2.Nf3 Nf6 3.Nxe5 d6 4.Nf3 Nxe4 5.d4 d5 |
| B8 | Scandinavian Defence | 1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.d4 Nf6 5.Nf3 c6 |
| B9 | Queen's Gambit Accepted | 1.d4 d5 2.c4 dxc4 3.Nf3 Nf6 4.e3 e6 5.Bxc4 c5 |
| B10 | Two Knights Defence | 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 Be7 5.O-O O-O |
| B11 | Philidor Defence | 1.e4 e5 2.Nf3 d6 3.d4 Nf6 4.Nc3 Nbd7 5.Bc4 Be7 |
| B12 | Dutch Defence | 1.d4 f5 2.g3 Nf6 3.Bg2 e6 4.Nf3 Be7 5.O-O O-O |

Persona repertoire: Pip uses W1 and W3 as White and B7 and B8 as Black, 4 plies deep. Odette adds W4,
W7, B2, B10 (6 plies). Ravi adds W2, W5, B3, B5, B9 (8 plies). Ingrid adds W6, W8, B4, B6, B11 (10
plies). Cordelia adds B1 and B12 and plays all 20, to the end of each line. When the opponent leaves the book, the engine
searches.

## 5. Daily puzzle rules (generator `ch-daily-1`)

- **Pool**: the 60 puzzles, each in 4 symmetries: identity, mirror files (a to h), colour swap (flip
  ranks, swap colours and the side to move) and both. 240 daily variants. Puzzles have no castling
  rights, so every symmetry is legal; the validator proves each variant again.
- **Weekday to chapter**: Monday chapter 1, Tuesday 2, Wednesday 3, Thursday 2, Friday 3, Saturday 4,
  Sunday 4 (easiest early in the week, hardest at the weekend). A "Today uses" strip names the theme.
- **Selection**: let `d` be the integer day number of the local date (days since 2024-01-01, a
  Monday) and `c` the chapter. The occurrence index `n` of chapter `c` is its week number times its
  days per week plus its slot in the week. Cycle `k = floor(n / 60)`; the cycle's order is a
  Fisher-Yates shuffle of the chapter's 60 variants, seeded by FNV-1a of `ch-daily-1|<c>|<k>` into a
  mulberry32 PRNG; the daily variant is element `n mod 60`. If the first element of a cycle equals the
  last of the previous one it is swapped with the second. So the same variant never repeats within
  30 weeks (chapter 1 within 60 weeks).
- **Validated**: a test walks 365 consecutive dates (two different start dates, across a leap day and
  a month end), asserting a legal, proven variant each day, the weekday chapter mapping, and no repeat
  of a variant within 30 weeks.
- **Archive**: the 30 previous local dates, regenerated from the same function.
- **Medallions**: Pawn 3, Knight 7, Bishop 14, Rook 30, Queen 60, King 100 streak days (see `economy.md`).

## 6. Cosmetics

| Board theme | Light square | Dark square | Frame |
|---|---|---|---|
| Walnut and Ivory | #E8D6B0 | #8B5A3C | brass hairline |
| Felt and Parchment | #E9DCC3 | #4F7A63 | dark walnut |
| Slate and Brass | #C9CCD0 | #5B6470 | brass |
| Midnight Study | #8C93B0 | #2B3250 | ink |

| Piece set | White pieces | Black pieces | Notes |
|---|---|---|---|
| Ivory and Ebony | #F7F0E1 | #2A1B12 | default, brass-lined outline |
| Boxwood and Rosewood | #E3C88E | #5A2B1F | warmer, softer |
| Brass and Ink | #D3A94B | #1B1410 | metallic highlights |
| Glass | #FFFFFF at 85% | #12161C at 85% | outlined, high legibility |

All pieces are SVG paths (Staunton silhouettes: king, queen, rook, bishop, knight, pawn) drawn by code
in `apps-games/chess/src/board/pieces`; themes only change fills, strokes and highlights.

## 7. Art slots (13, generated art covers everything except the board and pieces)

Palette (art bible): walnut `#2A1B12`, walnut light `#4A3220`, ivory `#F4EBDD`, parchment `#E9DCC3`,
brass `#B8893A`, felt green `#2F5D4A`, ember `#C0583A`, ink `#1B1410`.

| Slot | Shape | Use | Brief |
|---|---|---|---|
| `icon` | square, opaque | app icon, legible at 48 px | A single carved wooden knight silhouette on a walnut and emerald badge, brass rim |
| `key-art` | 2:3 portrait | Home hero, store | Warm studio, a board mid-game, empty band in the upper third for the title |
| `backdrop-studio` | 2:3 portrait | Home, Settings, Statistics | Walnut-and-ivory studio, calm low-detail centre where the board sits |
| `backdrop-parlor` | 2:3 portrait | Play setup and Game | A softly lit parlour with a green felt table, low detail centre |
| `backdrop-library` | 2:3 portrait | Chapters 1 and 2, Puzzles | Wood-panelled library, lamps, leather books, low detail centre |
| `backdrop-tournament` | 2:3 portrait | Chapters 3 and 4, Daily | A hushed tournament hall, rows of tables, one lit board, low detail centre |
| `portrait-novice` | 3:4 transparent bust | Pip Marlowe | Cheerful park player, flat cap, scarf, warm light |
| `portrait-club` | 3:4 transparent bust | Odette Vance | Composed club player, cardigan, reading glasses on a chain |
| `portrait-tactician` | 3:4 transparent bust | Ravi Okafor | Sharp-eyed analyst, rolled sleeves, pen behind the ear |
| `portrait-candidate` | 3:4 transparent bust | Ingrid Solheim | Calm and precise, hair tied back, wool jumper |
| `portrait-master` | 3:4 transparent bust | Dame Cordelia Hart | Poised grandmaster, tailored jacket, brass brooch |
| `daily-medallion` | square transparent | Daily screen and share | A brass medallion with a pawn relief, six tiers drawn by code around it |
| `feature-graphic` | 3:2 landscape, no text | store feature graphic | The studio from a low angle, board in the foreground |

The five portraits share framing and lighting (same bust crop, same warm side-light) and are reviewed as a set.

## 8. Audio plan (CC0 only)

At least 14 effects: `move`, `capture`, `check`, `castle`, `promote`, `select`, `illegal`, `button`,
`win`, `lose`, `draw`, `puzzle-solved`, `puzzle-wrong`, `star`, optional `unlock`; one calm loop for
music. All from Kenney packs or sources that explicitly state CC0 (record the URL and licence per
file). Haptics: light tick on select, medium on capture, double pulse on check, success on win.

## 9. How to play (6 pages)

1. The board and pieces. 2. Special moves (castling, en passant, promotion). 3. Check, checkmate and
draws. 4. Notation and reading the move list. 5. Puzzles and stars. 6. Daily puzzle and streak.

## 10. Not applicable

Customers, cases and evidence, lore entries, constellations, currencies, shop items, levels with
timers, online opponents, ranked ladders and seasonal events: Chess has none of these in v1.
