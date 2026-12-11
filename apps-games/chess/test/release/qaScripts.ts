export interface QaScript {
  readonly name: string;
  readonly fen: string | null;
  readonly moves: string;
  readonly reason: "checkmate" | "stalemate" | "threefold" | "fifty-move" | "insufficient-material";
  readonly token: "1-0" | "0-1" | "1/2-1/2";
}

export const QA_SCRIPTS: readonly QaScript[] = [
  { name: "Fool's mate", fen: null, moves: "f3 e5 g4 Qh4#", reason: "checkmate", token: "0-1" },
  {
    name: "Scholar's mate",
    fen: null,
    moves: "e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#",
    reason: "checkmate",
    token: "1-0",
  },
  {
    name: "Threefold repetition",
    fen: null,
    moves: "Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8",
    reason: "threefold",
    token: "1/2-1/2",
  },
  {
    name: "Stalemate in ten moves",
    fen: null,
    moves: "e3 a5 Qh5 Ra6 Qxa5 h5 Qxc7 Rah6 h4 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6 Qe6",
    reason: "stalemate",
    token: "1/2-1/2",
  },
  {
    name: "Stalemate from a position",
    fen: "7k/8/5K2/8/8/8/6Q1/8 w - - 0 1",
    moves: "Qg6",
    reason: "stalemate",
    token: "1/2-1/2",
  },
  {
    name: "Checkmate from a position",
    fen: "7k/8/5K2/8/8/8/6Q1/8 w - - 0 1",
    moves: "Qg7#",
    reason: "checkmate",
    token: "1-0",
  },
  {
    name: "Fifty-move rule",
    fen: "7k/8/8/8/8/8/R7/K7 w - - 99 80",
    moves: "Rb2",
    reason: "fifty-move",
    token: "1/2-1/2",
  },
  {
    name: "Insufficient material",
    fen: "7k/8/8/8/2B5/8/4n3/K7 w - - 0 1",
    moves: "Bxe2",
    reason: "insufficient-material",
    token: "1/2-1/2",
  },
];

export interface MoveScript {
  readonly name: string;
  readonly moves: string;
  readonly expect: readonly string[];
}

export const MOVE_SCRIPTS: readonly MoveScript[] = [
  {
    name: "Castling kingside and queenside",
    moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6 Nc3 Be6 Bg5 Qd7 Qd2 O-O-O",
    expect: ["O-O", "O-O-O"],
  },
  { name: "En passant", moves: "e4 a6 e5 d5 exd6", expect: ["exd6"] },
  {
    name: "Promotion by capture",
    moves: "h4 g5 hxg5 h6 gxh6 Bg7 hxg7 Nf6 gxh8=Q+",
    expect: ["gxh8=Q+"],
  },
];
