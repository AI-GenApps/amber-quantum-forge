// The fixed benchmark set: the start position plus twelve varied middlegames and endgames.
export const BENCH_POSITIONS: readonly { name: string; fen: string }[] = [
  { name: "start", fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" },
  { name: "kiwipete", fen: "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1" },
  { name: "ruy-lopez", fen: "r1bqk2r/2ppbppp/p1n2n2/1p2p3/4P3/1B3N2/PPPP1PPP/RNBQR1K1 b kq - 1 7" },
  {
    name: "open-sicilian",
    fen: "rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6",
  },
  {
    name: "queens-gambit",
    fen: "r1bqkb1r/pp3ppp/2n1pn2/2pp4/2PP4/2N2N2/PP2PPPP/R1BQKB1R w KQkq - 0 6",
  },
  {
    name: "kings-indian",
    fen: "r1bq1rk1/ppp1ppbp/2np1np1/8/2PPP3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 4 8",
  },
  {
    name: "open-middlegame",
    fen: "r2q1rk1/pp2bppp/2n1pn2/3p4/3P1B2/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 10",
  },
  { name: "tactical", fen: "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1" },
  { name: "rook-endgame", fen: "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1" },
  { name: "queen-endgame", fen: "8/5pk1/6p1/3q4/8/6P1/5PK1/3Q4 w - - 0 1" },
  { name: "minor-endgame", fen: "8/3k4/2b5/8/3P4/2N5/5K2/8 w - - 0 1" },
  { name: "pawn-endgame", fen: "8/8/1p1k4/p1p5/P1P1K3/1P6/8/8 w - - 0 1" },
  { name: "rook-vs-pawns", fen: "6k1/5p2/6p1/8/5P2/6P1/R5K1/8 w - - 0 1" },
];
