import { describe, expect, it } from "vitest";
import { perft } from "./helpers/perft";
import { mustParse, PERFT_SUITE } from "./helpers/positions";

const run = (fen: string, depth: number): number => perft(mustParse(fen), depth);

const slow = process.env.CHESS_FAST === "1" ? it.skip : it;

describe("perft", () => {
  it("start position depths 1 to 4", () => {
    const counts = [1, 2, 3, 4].map((depth) => run(PERFT_SUITE.start, depth));
    expect(counts).toEqual([20, 400, 8902, 197281]);
  });

  it("kiwipete depths 1 to 3", () => {
    const counts = [1, 2, 3].map((depth) => run(PERFT_SUITE.kiwipete, depth));
    expect(counts).toEqual([48, 2039, 97862]);
  });

  slow("kiwipete depth 4 (slow)", () => {
    expect(run(PERFT_SUITE.kiwipete, 4)).toBe(4085603);
  });

  it("position 3 depths 1 to 3", () => {
    expect([1, 2, 3].map((depth) => run(PERFT_SUITE.position3, depth))).toEqual([14, 191, 2812]);
  });

  it("position 4 depths 1 to 3", () => {
    expect([1, 2, 3].map((depth) => run(PERFT_SUITE.position4, depth))).toEqual([6, 264, 9467]);
  });

  it("position 5 depths 1 to 3", () => {
    expect([1, 2, 3].map((depth) => run(PERFT_SUITE.position5, depth))).toEqual([44, 1486, 62379]);
  });

  it("position 6 depths 1 to 3", () => {
    expect([1, 2, 3].map((depth) => run(PERFT_SUITE.position6, depth))).toEqual([46, 2079, 89890]);
  });

  it("positions 3, 4 and 5 at depth 4", () => {
    expect(run(PERFT_SUITE.position3, 4)).toBe(43238);
    expect(run(PERFT_SUITE.position4, 4)).toBe(422333);
    expect(run(PERFT_SUITE.position5, 4)).toBe(2103487);
  });

  it("start position depth 4 finishes within the generous guard", () => {
    const started = performance.now();
    run(PERFT_SUITE.start, 4);
    expect(performance.now() - started).toBeLessThan(5000);
  });
});
