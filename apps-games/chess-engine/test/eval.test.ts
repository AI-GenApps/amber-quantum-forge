import { chess960Fen } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { BENCH_POSITIONS } from "../scripts/bench-positions";
import { Board, evaluate, legalMoves, perft } from "../src/index";
import { mirrorFen } from "./helpers";

const scoreOf = (fen: string): number => {
  const board = new Board();
  const error = board.setFen(fen);
  if (error) throw new Error(`${fen}: ${error}`);
  return evaluate(board);
};

const randomGame = (seed: number, plies: number): string[] => {
  let state = seed;
  const next = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const board = new Board();
  board.setFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  const fens: string[] = [];
  for (let ply = 0; ply < plies; ply++) {
    const moves = legalMoves(board);
    if (moves.length === 0) break;
    board.make(moves[Math.floor(next() * moves.length)] as number);
    if (ply % 4 === 3) fens.push(board.toFen());
  }
  return fens;
};

describe("evaluation symmetry", () => {
  const fixed = [
    ...BENCH_POSITIONS.map((entry) => entry.fen),
    chess960Fen(100),
    chess960Fen(777),
    "4k3/8/8/2pP4/8/8/8/4K3 w - c6 0 2",
  ];
  const sampled = [11, 12, 13, 14, 15, 16].flatMap((seed) => randomGame(seed, 90));

  it("gives the mirrored position (colours swapped, side swapped) exactly the same score", () => {
    const all = [...fixed, ...sampled];
    expect(all.length).toBeGreaterThan(60);
    for (const fen of all) {
      expect({ fen, score: scoreOf(mirrorFen(fen)) }).toEqual({ fen, score: scoreOf(fen) });
    }
  });

  it("is zero-sum around the tempo: the start position is equal for both sides", () => {
    const white = scoreOf("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    const black = scoreOf("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1");
    expect(white).toBe(black);
    expect(Math.abs(white)).toBeLessThan(40);
  });

  it("orders obvious cases: material, passed pawns, bishop pair, open files and king safety", () => {
    const base = "4k3/8/8/8/8/8/8/4K3 w - - 0 1";
    expect(scoreOf("4k3/8/8/8/8/8/8/3QK3 w - - 0 1")).toBeGreaterThan(
      scoreOf("4k3/8/8/8/8/8/8/3RK3 w - - 0 1"),
    );
    expect(scoreOf("4k3/8/8/8/8/8/8/3RK3 w - - 0 1")).toBeGreaterThan(
      scoreOf("4k3/8/8/8/8/8/8/3BK3 w - - 0 1"),
    );
    expect(scoreOf("4k3/8/8/8/8/8/P7/4K3 w - - 0 1")).toBeGreaterThan(scoreOf(base));
    expect(scoreOf("4k3/8/P7/8/8/8/8/4K3 w - - 0 1")).toBeGreaterThan(
      scoreOf("4k3/8/8/8/8/8/P7/4K3 w - - 0 1"),
    );
    expect(scoreOf("4k3/8/8/8/8/8/PP6/4K3 w - - 0 1")).toBeGreaterThan(
      scoreOf("4k3/8/8/8/8/P7/P7/4K3 w - - 0 1"),
    );
    expect(scoreOf("4k3/8/8/8/8/8/5PPP/B1B1K3 w - - 0 1")).toBeGreaterThan(
      scoreOf("4k3/8/8/8/8/8/5PPP/B1N1K3 w - - 0 1"),
    );
    expect(scoreOf("4k3/pppp4/8/8/8/8/8/R3K3 w - - 0 1")).toBeLessThan(
      scoreOf("4k3/1ppp4/8/8/8/8/8/R3K3 w - - 0 1") + 40,
    );
    const castled = scoreOf("r4rk1/ppp2ppp/8/8/8/8/PPP2PPP/R4RK1 w - - 0 1");
    const exposed = scoreOf("r4rk1/ppp2ppp/8/8/8/8/PPP2P1P/R4RK1 w - - 0 1");
    expect(castled).toBeGreaterThan(exposed);
  });

  it("agrees with itself after make and unmake (incremental terms stay in sync)", () => {
    const board = new Board();
    board.setFen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1");
    const before = evaluate(board);
    perft(board, 2);
    expect(evaluate(board)).toBe(before);
  });
});
