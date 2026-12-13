// Mate suite: 27 positions, forced mate in 1 to 4 for the side to move.
//
// Source and reasoning: the positions are classic patterns (back-rank, smothered, Arabian, scholar's
// and fool's mate, rook ladder, queen and bishop batteries) written for this repository, plus sparse
// king-and-pieces endings composed by placing pieces at random and keeping those where the engine
// reports a short mate. Every entry was then proven independently: an exhaustive search over chess-core's
// move generator (no heuristics, no pruning) found the shortest forced mate N and every first move
// that mates in N. `moves` lists all of them, so any shortest mate is accepted.
export interface MateCase {
  readonly name: string;
  readonly fen: string;
  readonly mate: number;
  readonly moves: readonly string[];
}

export const MATE_SUITE: readonly MateCase[] = [
  { name: "back-rank mate with a rook", fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", mate: 1, moves: ["a1a8"] },
  { name: "smothered mate", fen: "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1", mate: 1, moves: ["g5f7"] },
  { name: "scholar's mate", fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", mate: 1, moves: ["h5f7"] },
  { name: "fool's mate (black to move)", fen: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2", mate: 1, moves: ["d8h4"] },
  { name: "arabian mate", fen: "7k/R7/5N2/8/8/8/8/6K1 w - - 0 1", mate: 1, moves: ["a7h7"] },
  { name: "queen mate beside the king", fen: "k7/8/1K6/8/8/8/8/6Q1 w - - 0 1", mate: 1, moves: ["g1g8"] },
  { name: "queen supported by a pawn (black to move)", fen: "6k1/8/8/8/8/6p1/5q2/7K b - - 0 1", mate: 1, moves: ["f2h2","f2f1"] },
  { name: "queen takes the back-rank rook", fen: "3r2k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1", mate: 1, moves: ["d1d8"] },
  { name: "two rook ladder", fen: "7k/8/8/8/8/8/R7/1R4K1 w - - 0 1", mate: 2, moves: ["b1b7","a2a7"] },
  { name: "two rooks on the file", fen: "2k3K1/8/8/8/6R1/8/3R4/8 w - - 0 1", mate: 2, moves: ["g4g7"] },
  { name: "queen and knight", fen: "1r6/5K2/4p2k/8/5N2/4Q3/8/8 w - - 0 1", mate: 2, moves: ["e3h3","f4e6"] },
  { name: "two rooks, king in the open", fen: "5R2/8/8/4KR2/8/8/7k/8 w - - 0 1", mate: 2, moves: ["f5g5","f8g8"] },
  { name: "queen and bishop battery", fen: "1k6/6KB/2Q5/8/3p4/8/8/8 w - - 0 1", mate: 2, moves: ["c6b6","h7e4"] },
  { name: "rook and queen against pawns", fen: "8/3p1p1K/8/6k1/8/5R2/Q7/8 w - - 0 1", mate: 2, moves: ["a2g2"] },
  { name: "queen and bishop, king boxed in", fen: "8/8/4Q3/8/4p3/8/4K3/k5B1 w - - 0 1", mate: 3, moves: ["g1d4","e6b3"] },
  { name: "king takes the rook, then mates", fen: "4KrNk/8/8/p7/8/8/8/4Q3 w - - 0 1", mate: 3, moves: ["e8f8"] },
  { name: "rook lift", fen: "k7/1Rp5/5R2/8/6p1/6K1/8/8 w - - 0 1", mate: 3, moves: ["b7c7","b7b4","b7b3","b7b2","b7b1"] },
  { name: "rook and queen against king and pawns", fen: "8/5p2/4R3/5p2/8/KQ6/3k4/8 w - - 0 1", mate: 3, moves: ["b3d5","b3e3","e6e7","e6e8","e6h6","e6e3","e6c6"] },
  { name: "queen and rook against rook", fen: "8/8/8/8/8/1Q2R3/4K3/k5r1 w - - 0 1", mate: 3, moves: ["b3c3","b3a3","b3a4"] },
  { name: "queen and bishop mate", fen: "6K1/p7/1kBQ4/8/8/8/8/8 w - - 0 1", mate: 3, moves: ["c6d7"] },
  { name: "rook ladder", fen: "3k4/8/8/1R6/RK6/8/8/8 w - - 0 1", mate: 3, moves: ["a4a7","b5b7"] },
  { name: "rooks against pawns", fen: "8/5R2/k7/7R/3p4/8/5p2/5K2 w - - 0 1", mate: 3, moves: ["f7f6"] },
  { name: "two rooks, king hunt", fen: "8/8/5k2/1R2R3/8/7K/8/8 w - - 0 1", mate: 4, moves: ["h3g4"] },
  { name: "rooks cut off the king", fen: "6k1/8/2R2R2/6pp/8/8/5K2/8 w - - 0 1", mate: 4, moves: ["c6c7","c6c8"] },
  { name: "rook against a knight", fen: "8/R7/p6k/R7/4p3/8/8/K7 w - - 0 1", mate: 4, moves: ["a5c5","a7a6"] },
  { name: "queen and rook against rook (mate in 4)", fen: "8/2r5/8/1K2k3/8/8/1R3Q2/8 w - - 0 1", mate: 4, moves: ["b2e2"] },
  { name: "rook and queen, pawn on h3", fen: "8/k7/1p6/K2R4/8/7p/8/3Q4 w - - 0 1", mate: 4, moves: ["a5b5","a5b4","a5a4"] },
];
