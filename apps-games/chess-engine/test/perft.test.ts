import {
  chess960Fen,
  legalMoves as coreLegalMoves,
  makeMove as coreMakeMove,
  type Position,
  parseFen,
  unmakeMove,
} from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { Board, perft } from "../src/index";

const corePerft = (position: Position, depth: number): number => {
  const moves = coreLegalMoves(position);
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (const move of moves) {
    const undo = coreMakeMove(position, move);
    nodes += corePerft(position, depth - 1);
    unmakeMove(position, move, undo);
  }
  return nodes;
};

const mine = (fen: string, depth: number): number => {
  const board = new Board();
  const error = board.setFen(fen);
  if (error) throw new Error(error);
  return perft(board, depth);
};

const reference = (fen: string, depth: number): number => {
  const parsed = parseFen(fen);
  if (!parsed.ok) throw new Error(parsed.error.message);
  return corePerft(parsed.position, depth);
};

const PUBLISHED: readonly (readonly [string, string, readonly number[]])[] = [
  [
    "start",
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    [20, 400, 8902, 197281, 4865609],
  ],
  [
    "kiwipete",
    "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    [48, 2039, 97862, 4085603],
  ],
  ["position 3", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812, 43238, 674624]],
  [
    "position 4",
    "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
    [6, 264, 9467, 422333],
  ],
  [
    "position 5",
    "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
    [44, 1486, 62379, 2103487],
  ],
  [
    "position 6",
    "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10",
    [46, 2079, 89890, 3894594],
  ],
  [
    "Chess960 a",
    "bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9",
    [21, 528, 12189, 326672, 8146062],
  ],
  [
    "Chess960 b",
    "2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9",
    [21, 807, 18002, 667366],
  ],
  [
    "Chess960 c",
    "b1q1rrkb/pppppppp/3nn3/8/P7/1PPP4/4PPPP/BQNNRKRB w GE - 1 9",
    [20, 479, 10471, 273318, 6417013],
  ],
  [
    "Chess960 d",
    "qbbnnrkr/2pp2pp/p7/1p2pp2/8/P3PP2/1PPP1KPP/QBBNNR1R w hf - 0 9",
    [22, 593, 13440, 382958],
  ],
  [
    "Chess960 e",
    "1nbbnrkr/p1p1ppp1/3p4/1p3P1p/3Pq2P/8/PPP1P1P1/QNBBNRKR w HFhf - 0 9",
    [28, 1120, 31058, 1171749],
  ],
  [
    "Chess960 f",
    "rbbqn1kr/pp2p1pp/6n1/2pp1p2/2P4P/P7/BP1PPPP1/R1BQNNKR w HAha - 0 9",
    [27, 916, 25798, 890435],
  ],
  [
    "Chess960 g",
    "rqbbknr1/1ppp2pp/p5n1/4pp2/P7/1PP5/1Q1PPPPP/R1BBKNRN w GAga - 0 9",
    [24, 600, 15347, 408207],
  ],
];

describe("perft against published counts", () => {
  it.each(PUBLISHED)("%s", (_name, fen, counts) => {
    const results = counts.map((_, index) => mine(fen, index + 1));
    expect(results).toEqual([...counts]);
  });
});

describe("perft equals chess-core's move generator", () => {
  const POSITIONS: readonly string[] = [
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 b - - 0 1",
    "r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R b KQ - 0 1",
    "8/P1k5/K7/8/8/8/8/8 w - - 0 1",
    "4k3/8/8/2pP4/8/8/8/4K3 w - c6 0 2",
    "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1",
    "n1n5/PPPk4/8/8/8/8/4Kppp/5N1N b - - 0 1",
    chess960Fen(0),
    chess960Fen(123),
    chess960Fen(518),
    chess960Fen(777),
    chess960Fen(959),
    "bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR b HFhf - 2 9",
  ];
  it.each(POSITIONS)("%s", (fen) => {
    for (const depth of [1, 2, 3]) expect(mine(fen, depth)).toBe(reference(fen, depth));
  });

  it("covers at least ten positions including Chess960 starts", () => {
    expect(POSITIONS.length).toBeGreaterThanOrEqual(10);
    expect(
      POSITIONS.filter((fen) => /[A-H]/.test(fen.split(" ")[2] ?? "") && !fen.includes("KQkq"))
        .length,
    ).toBeGreaterThanOrEqual(2);
  });
});

describe("make and unmake", () => {
  it("restores the hash, evaluation terms and piece lists after a deep perft", () => {
    const board = new Board();
    board.setFen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1");
    const before = {
      lo: board.hashLo,
      hi: board.hashHi,
      mg: board.mg,
      eg: board.eg,
      phase: board.phase,
      fen: board.sq.slice(),
    };
    perft(board, 3);
    expect(board.hashLo).toBe(before.lo);
    expect(board.hashHi).toBe(before.hi);
    expect(board.mg).toBe(before.mg);
    expect(board.eg).toBe(before.eg);
    expect(board.phase).toBe(before.phase);
    expect(board.sq).toEqual(before.fen);
  });
});
