// Tactics suite: positions where the best move wins material (or mates), each with the accepted
// first moves. Every entry is a distinct position; the test also replays each one with the colours
// flipped as an extra, but those replays are not counted towards the 30 positions.
//
// Where the positions come from (nothing is copied from an engine; the textbook lines are public
// chess knowledge and the positions were typed in by hand):
//  - "pattern": small hand-built positions of one motif (fork, pin, skewer, discovered attack,
//    hanging queen, decoy then fork, trapped bishop, underpromotion, smothered mate).
//  - "classic": well-known positions from theory and from famous games (opening traps, Opera Game,
//    Reti-Tartakower 1910, the Reti study).
//  - "game": positions that came out of games between this engine and the chess-core personas,
//    kept when a shallow search (depth 2 or 3) and a deeper one (depth 9 or 10) disagree by a wide
//    margin; the `why` text only repeats the engine's own line and the measured gap.
//
// How each entry was verified:
//  1. scripts/tactics-oracle.ts: a separate material-only alpha-beta over chess-core's move
//     generator (no pruning, no transposition table, capture-only quiescence, mate scores). For the
//     15 entries added in fix round 1 its best move at 5 plies equals the listed move, except the two
//     marked `horizon: true` (Noah's Ark and the Reti study are too deep for it; they rest on the
//     textbook line in `why`). For the 17 original entries it was run at 4 plies and confirms 14 of
//     them (ties included); it cannot separate the listed move from other moves for "pinned knight falls to a pawn"
//     and "win the knight on the fifth" (every move wins the knight), Legal's trap and Fried Liver
//     (both beyond its horizon), so those four rest on the textbook reasoning in their names.
//  2. The engine must find the move within depth 12 (test/tactics.test.ts, deterministic).
//  3. `deep: true` means a depth-1 search of the engine does NOT already play the listed move; the
//     test asserts it. Entries without the flag were solved at depth 1 when the suite was written:
//     the engine's quiescence search includes checking moves and it extends checks, so one-move
//     captures, forks with check and short mates fall out of a depth-1 search. They stay as
//     regression cases, but the suite also demands at least 15 `deep` entries.
export type TacticKind = "pattern" | "classic" | "game";

export interface TacticCase {
  readonly name: string;
  readonly fen: string;
  readonly moves: readonly string[];
  readonly kind?: TacticKind;
  // The idea behind the move, in plain words (new entries; the first 17 predate this field).
  readonly why?: string;
  // True when a depth-1 search does not find the move (verified by the test).
  readonly deep?: boolean;
  // True when the material oracle cannot see the point at 5 plies; the entry rests on the line in `why`.
  readonly horizon?: boolean;
}

export const TACTICS_SUITE: readonly TacticCase[] = [
  { name: "discovered check wins the queen", fen: "4k3/8/8/4N3/2q5/8/8/4R1K1 w - - 0 1", moves: ["e5c4"] },
  { name: "knight fork of king and rook", fen: "4r1k1/5p1p/8/8/4N3/8/5PPP/6K1 w - - 0 1", moves: ["e4f6"] },
  { name: "bishop skewer of king and queen", fen: "7q/6k1/8/8/8/8/8/2B1K3 w - - 0 1", moves: ["c1b2"] },
  { name: "pinned knight falls to a pawn", fen: "4k3/8/2n5/1B1P4/8/8/8/4K3 w - - 0 1", moves: ["d5c6", "b5c6"] },
  { name: "win the knight on the fifth", fen: "3r2k1/5ppp/8/3n4/8/1B6/5PPP/3R2K1 w - - 0 1", moves: ["b3d5", "d1d5"] },
  { name: "rook check wins the queen", fen: "4k3/3q4/8/8/8/8/8/3RK2R w - - 0 1", moves: ["h1h8"] },
  { name: "take the loose queen", fen: "6k1/5p1p/6p1/8/8/1q6/5PPP/1R4K1 w - - 0 1", moves: ["b1b3"] },
  { name: "rook takes the pinned queen", fen: "4k3/8/8/8/4q3/8/4R3/4K3 w - - 0 1", moves: ["e2e4"] },
  { name: "Legal's trap", fen: "rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5", moves: ["f3e5"], deep: true },
  { name: "Fried Liver attack", fen: "r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6", moves: ["g5f7"], deep: true },
  { name: "queen takes the bishop on c7 with a double attack", fen: "1rb2k1r/p1p3pp/1pQ5/2N2pq1/1PBB4/P3P3/n2P1PPP/4K2R w K - 2 19", moves: ["c6c7"], deep: true },
  { name: "pawn push traps the rook (en passant available)", fen: "6k1/3r2pr/2p5/ppB3Pp/7R/2PP1K2/P1P2P2/4R3 w - a6 0 34", moves: ["g5g6"], deep: true },
  { name: "rook takes the rook with a pin", fen: "3rRrk1/1b1P3p/p3R3/1p3p2/2P5/1P1B4/1P3PP1/6K1 w - - 2 33", moves: ["e8d8"], deep: true },
  { name: "rook check and fork (black to move)", fen: "r6k/1p4pp/5q2/8/p1P5/PPB5/1K2Q2P/5r2 b - - 3 28", moves: ["f1f2"], deep: true },
  { name: "rook invades the seventh with a double attack", fen: "4k2r/1p1R2p1/7p/p7/2B5/P7/1Pn2PPP/R1B3K1 w - - 1 29", moves: ["d7b7"], deep: true },
  { name: "passed pawn push in a bishop ending (black to move)", fen: "k7/8/p7/1p2Kb1p/4p2P/P7/8/8 b - - 1 53", moves: ["e4e3"], deep: true },
  { name: "rook lift wins the exchange", fen: "r2Rr1k1/1bP3pp/p3p3/1p2np2/1B2p3/P7/1PP1BPPP/3R2K1 w - - 2 21", moves: ["d8a8"], deep: true },
  {
    name: "decoy the queen, then fork king and queen",
    fen: "r2q2k1/pppb1p1p/8/8/4N3/8/5PPP/3R2K1 w - - 0 1",
    moves: ["d1d7"], deep: true,
    kind: "pattern",
    why: "Rxd7 Qxd7 and now Nf6+ forks the king and the queen (the g-pawn is gone, so nothing takes on f6). Playing Nf6+ at once fails to Qxf6.",
  },
  {
    name: "queen sacrifice, smothered mate",
    fen: "5r1k/pp2N1pp/8/6N1/8/8/Q5PP/6K1 w - - 0 1",
    moves: ["a2g8"],
    kind: "pattern",
    why: "Qg8+ Rxg8 (the king cannot take, the e7 knight guards g8) Nf7#: the king is smothered by its own rook and pawns.",
  },
  {
    name: "Elephant Trap (black to move)",
    fen: "r1bqkb1r/pppn1ppp/5n2/3N2B1/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 6",
    moves: ["f6d5"], deep: true,
    kind: "classic",
    why: "Queen's Gambit Declined trap: ...Nxd5! 7.Bxd8 Bb4+ 8.Qd2 Bxd2+ 9.Kxd2 Kxd8 and black has won a knight. The d7 knight is pinned by the g5 bishop only after the queen has gone, so the capture works.",
  },
  {
    name: "Noah's Ark Trap (black to move)",
    fen: "r1bqkbnr/2p2ppp/p2p4/1p6/3QP3/1B6/PPP2PPP/RNB1K2R b KQkq - 0 8",
    moves: ["c7c5"], deep: true, horizon: true,
    kind: "classic",
    why: "Ruy Lopez trap: after Qxd4 the pawn push ...c5 hits the queen, and ...c4 next traps the b3 bishop behind the b5/c4 pawns, so a whole piece is won.",
  },
  {
    name: "Opera Game: queen sacrifice for mate",
    fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w - - 0 16",
    moves: ["b3b8"],
    kind: "classic",
    why: "Morphy, 1858: 16.Qb8+! Nxb8 17.Rd8# (the rook is protected by the g5 bishop and the e8 king has no squares).",
  },
  {
    name: "Reti-Tartakower 1910: queen sacrifice, double check",
    fen: "rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9",
    moves: ["d3d8"], deep: true,
    kind: "classic",
    why: "9.Qd8+! Kxd8 10.Bg5+ (double check, the d-file rook and the bishop) Ke8 11.Rd8# (10...Kc7 11.Bd8# also mates).",
  },
  {
    name: "Reti study: the king runs for both pawns",
    fen: "7K/8/k1P5/7p/8/8/8/8 w - - 0 1",
    moves: ["h8g7"], deep: true, horizon: true,
    kind: "classic",
    why: "Reti 1921, a draw: 1.Kg7! h4 2.Kf6 Kb6 3.Ke5 h3 4.Kd6 and the king is in the square of the h-pawn and supports the c-pawn at the same time. Pushing c7 loses to Kb7.",
  },
  {
    name: "underpromotion to a knight wins the queen",
    fen: "8/q1P1k3/8/8/8/8/6P1/7K w - - 0 1",
    moves: ["c7c8n"],
    kind: "pattern",
    why: "c8=N+ checks the king and attacks the queen on a7. A queen on c8 only gives equal material after ...Qa1+.",
  },
  {
    name: "pawn push wins the trapped bishop",
    fen: "8/5pkp/6p1/8/8/8/bPRN1PPP/6K1 w - - 0 1",
    moves: ["b2b3"], deep: true,
    kind: "pattern",
    why: "b3 opens the second rank so the c2 rook hits the a2 bishop, and b1 is covered by the knight and b3 by the knight and pawn: the bishop has no square.",
  },
  {
    name: "Petrov trap: discovered check and the queen",
    fen: "rnbqkb1r/pppp1ppp/5n2/4N3/8/8/PPPPQPPP/RNB1KB1R w KQkq - 0 5",
    moves: ["e5c6"],
    kind: "classic",
    why: "After 4...Nf6? the knight jumps with a discovered check from Qe2 and attacks the queen on d8: Nc6+ Be7 (or Qe7) Nxd8.",
  },
  {
    name: "game: bishop takes the rook, then the b7 pawn falls",
    fen: "1rn3k1/Rpq1rpp1/6n1/2B1p2p/1QB1P3/2PP2PP/5P2/1R4K1 w - - 3 32",
    moves: ["c5e7"], deep: true,
    kind: "game",
    why: "Engine line Bxe7 Nxe7 Rxb7 Rxb7 Qxb7: the queen on b7 is protected by the b1 rook and wins a pawn with a double attack. A depth-3 search prefers Ra2 or Ra5. At depth 10 the next best move is 260 cp lower.",
  },
  {
    name: "game: king to b6, then promote",
    fen: "7k/P1B5/3R3N/1K4q1/1p4P1/4r3/8/8 w - - 0 1",
    moves: ["b5b6"], deep: true,
    kind: "game",
    why: "Engine line Kb6 Kh7 a8=Q: the king blocks the queen's check on the a-pawn's path and the pawn queens. At depth 10 the next best move is 670 cp lower.",
  },
  {
    name: "Saavedra study: underpromote to a rook to avoid stalemate",
    fen: "8/2P5/8/8/3r4/8/2K5/k7 w - - 0 6",
    moves: ["c7c8r"], deep: true,
    kind: "classic",
    why: "Saavedra 1895, final position: c8=Q? Rc4+! Qxc4 is stalemate, but c8=R! keeps the win (a depth-1 search plays the queen).",
  },
  {
    name: "game: rook to a2 hits the pinned bishop (black to move)",
    fen: "8/1pp1k3/3npb2/3p4/r7/2P1PN2/1B2KP2/6R1 b - - 1 31",
    moves: ["a4a2"], deep: true,
    kind: "game",
    why: "Ra2 pins the b2 bishop to the king on e2 along the second rank. Engine line Ra2 Nd2 Rxb2 Rb1 Bc3 Rxb2 Bxb2 leaves black a piece up. At depth 10 the next best move is 300 cp lower.",
  },
  {
    name: "game: rook sacrifice on d2, queen takes b2 (black to move)",
    fen: "2k4r/3r3p/1qp5/4p3/7Q/4PP2/P2B2P1/R3K2n b - - 0 28",
    moves: ["d7d2"], deep: true,
    kind: "game",
    why: "Engine line Rxd2 Kxd2 Qxb2+ Kd3 Nf2+ Qxf2 Qxf2: after the queen check drives the king to d3, the h1 knight checks on f2 and decoys the h4 queen, so black wins the queen for a knight. At depth 10 the next best move is 290 cp lower.",
  },
];
