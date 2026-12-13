import { describe, expect, it } from "vitest";
import { perft } from "./helpers/perft";
import { mustParse } from "./helpers/positions";

// Published Chess960 perft results (the set used by Stockfish's perft suite). Castling fields
// use Shredder letters, so these also prove the X-FEN/Shredder parser.
const SUITE: readonly (readonly [string, readonly number[]])[] = [
  ["bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9", [21, 528, 12189, 326672]],
  ["2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9", [21, 807, 18002, 667366]],
  ["b1q1rrkb/pppppppp/3nn3/8/P7/1PPP4/4PPPP/BQNNRKRB w GE - 1 9", [20, 479, 10471, 273318]],
  ["qbbnnrkr/2pp2pp/p7/1p2pp2/8/P3PP2/1PPP1KPP/QBBNNR1R w hf - 0 9", [22, 593, 13440, 382958]],
  [
    "1nbbnrkr/p1p1ppp1/3p4/1p3P1p/3Pq2P/8/PPP1P1P1/QNBBNRKR w HFhf - 0 9",
    [28, 1120, 31058, 1171749],
  ],
  ["rbbqn1kr/pp2p1pp/6n1/2pp1p2/2P4P/P7/BP1PPPP1/R1BQNNKR w HAha - 0 9", [27, 916, 25798, 890435]],
  ["rqbbknr1/1ppp2pp/p5n1/4pp2/P7/1PP5/1Q1PPPPP/R1BBKNRN w GAga - 0 9", [24, 600, 15347, 408207]],
];

const slow = process.env.CHESS_FAST === "1" ? it.skip : it;

describe("Chess960 perft", () => {
  it.each(SUITE)("matches the published counts for %s", (fen, counts) => {
    const position = mustParse(fen);
    expect(counts.map((_, i) => perft(position, i + 1))).toEqual([...counts]);
  });

  slow("matches depth 5 for two positions (slow)", () => {
    expect(perft(mustParse(SUITE[0]?.[0] ?? ""), 5)).toBe(8146062);
    expect(perft(mustParse(SUITE[2]?.[0] ?? ""), 5)).toBe(6417013);
  });

  it("leaves the position untouched", () => {
    const fen = SUITE[4]?.[0] ?? "";
    const position = mustParse(fen);
    const before = {
      board: position.board.slice(),
      castling: position.castling,
      hash: position.hash,
    };
    perft(position, 3);
    expect(position.board).toEqual(before.board);
    expect(position.castling).toBe(before.castling);
    expect(position.hash).toBe(before.hash);
  });
});
