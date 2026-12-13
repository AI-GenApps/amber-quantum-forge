# Chess960, handicap and per-side clocks in chess-core

Source files in `src` carry no comments (enforced by `test/architecture.test.ts`), so the contracts live here.

## Position fields

- `Position.rooks` (Int8Array of 4): starting square of the rook behind each castling right, indexed by the right's bit (0 white king side, 1 white queen side, 2 black king side, 3 black queen side), -1 when never held. Fixed for the whole game.
- `Position.chess960` (boolean): which castling move encoding is in use (below). Set by `parseFen`, copied by `clonePosition`, never changed by make/unmake.

## Castling move encoding

A castling move always carries `MoveFlag.Castle`, `from` = the king's square.

- Classical positions (`chess960 === false`, king on the e-file and rooks in the corners): `to` = the king's destination (g or c file). Identical to the encoding before Chess960 existed.
- Chess960 positions (`chess960 === true`): `to` = the square of the castling rook ("king takes own rook"). This is unambiguous even when the king already stands on g1/c1 or when the king would otherwise step onto a rook. It is also the UCI convention for Chess960.
- In both encodings the king ends on the g or c file and the rook on the f or d file. `castleSquares(position, move, color)` returns all four squares (use it for animation and highlights).
- SAN is `O-O` / `O-O-O` in both. `parseSan` never lets a plain `Kh1` select a castling move.
- `Game.play(move)` matches by from/to/promotion, so a UI must send the encoding of the position it plays on.

## Castling legality (FIDE)

Every square between king and king destination and between rook and rook destination must be empty except for the castling king and rook. The king may not start in, cross or land on an attacked square (crossing and starting squares are tested on the current board, the landing square again after the rook has left, which catches a rook that shielded the king along the back rank). A right is lost when the king moves, when that specific rook moves, or when that rook is captured.

## FEN

- Parsing accepts classical `KQkq`, X-FEN (`K`/`Q` name the outermost rook on that side of the king) and Shredder file letters (`HAha`), in any order.
- A position is `chess960` when any right has the king off the e-file or a rook off the corner file.
- `toFen` prints `KQkq` for classical positions and Shredder letters (white king side, white queen side, black king side, black queen side) for Chess960 positions. A classical start written with `HAha` therefore prints back as `KQkq`; Chess960 FENs round trip exactly.

## PGN

`exportPgn` writes `[Variant "Chess960"]`, `[SetUp "1"]` and `[FEN ...]` for Chess960 starts, and also when `options.chess960` is set for index 518. `importPgn` accepts Standard, Chess960 (and common spellings) and refuses other variants with `unsupported-variant`.

## Start positions and handicap

- `chess960Layout(index)`, `chess960Fen(index)` follow Scharnagl numbering 0..959; `chess960Fen(518)` is `START_FEN`. `randomChess960Index(rng)` takes any `Rng` (the core never touches ambient randomness); `seededChess960Index(seed)` is reproducible.
- `buildHandicapFen(squares)` removes pieces from the standard start; kings and empty squares are ignored, rights of removed rooks are dropped. `handicapPresetSquares` / `handicapPresetFen` cover `noEdgePawns`, `noRooks`, `noQueen`, `noBishopsAndRooks` for white, black or both.

## Clocks

`TimeSetting` = `null` | `TimeControl` | `SplitTimeControl {white, black}`. `createClock`/`startClock` accept all three. `ClockState.control` is the shared control, or White's when `blackControl` is present (it is omitted from the stored JSON when both sides share one control, so the old shape is unchanged). `controlFor(clock, color)` and `clockSetting(clock)` read it back; `readClock` accepts both shapes.
