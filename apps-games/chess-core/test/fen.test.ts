import { describe, expect, it } from "vitest";
import { createPosition, parseFen, START_FEN, toFen } from "../src/fen";
import { computeHash } from "../src/zobrist";
import { mustParse, PERFT_SUITE, randomPlayout } from "./helpers/positions";

const LITERALS = [
  START_FEN,
  ...Object.values(PERFT_SUITE),
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
  "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2",
  "8/8/8/8/8/8/8/K6k w - - 0 1",
  "4k3/8/8/8/8/8/8/4K2R w K - 12 40",
  "r3k3/8/8/8/8/8/8/4K3 b q - 99 120",
  "7k/8/8/3pP3/8/8/8/7K w - d6 0 3",
];

const generated = (): string[] => {
  const fens: string[] = [];
  for (const [seed, plies] of [
    [11, 30],
    [12, 45],
    [13, 60],
  ] as const) {
    const positions = randomPlayout(seed, plies, createPosition());
    for (let i = 5; i < positions.length && fens.length < 60; i += 7) {
      const position = positions[i];
      if (position) fens.push(toFen(position));
    }
  }
  return fens;
};

describe("fen round trip", () => {
  const fens = [...LITERALS, ...generated()].slice(0, 36);

  it("covers at least 30 positions", () => {
    expect(fens.length).toBeGreaterThanOrEqual(30);
  });

  it.each(fens)("round trips %s", (fen) => {
    const result = parseFen(fen);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(toFen(result.position)).toBe(fen);
      expect(result.position.hash).toBe(computeHash(result.position));
    }
  });

  it("accepts extra whitespace", () => {
    expect(parseFen(`  ${START_FEN.replace(/ /g, "   ")} `).ok).toBe(true);
  });
});

const MALFORMED: readonly (readonly [string, string])[] = [
  ["", "field-count"],
  ["8/8/8/8/8/8/8/8", "field-count"],
  ["8/8/8/8/8/8/8/K6k w - -", "field-count"],
  ["8/8/8/8/8/8/8/K6k w - - 0 1 extra", "field-count"],
  ["8/8/8/8/8/8/K6k w - - 0 1", "bad-placement"],
  ["8/8/8/8/8/8/8/K6k/8 w - - 0 1", "bad-placement"],
  ["8/8/8/8/8/8/8/K5k w - - 0 1", "bad-placement"],
  ["8/8/8/8/8/8/8/K7k w - - 0 1", "bad-placement"],
  ["8/8/8/8/8/8/8/K6x w - - 0 1", "bad-placement"],
  ["9/8/8/8/8/8/8/K6k w - - 0 1", "bad-placement"],
  ["8/8/8/8/8/8/8/8 w - - 0 1", "king-count"],
  ["8/8/8/8/8/8/8/K7 w - - 0 1", "king-count"],
  ["k7/8/8/8/8/8/8/K1K5 w - - 0 1", "king-count"],
  ["kk6/8/8/8/8/8/8/K7 w - - 0 1", "king-count"],
  ["k7/8/8/8/8/8/8/KP6 w - - 0 1", "pawn-rank"],
  ["kP6/8/8/8/8/8/8/K7 w - - 0 1", "pawn-rank"],
  ["k7/8/8/8/8/8/8/K6p w - - 0 1", "pawn-rank"],
  ["7k/8/8/8/8/8/8/K6R w - - 0 1", "opponent-in-check"],
  ["k7/8/8/8/8/8/8/K6r b - - 0 1", "opponent-in-check"],
  ["8/8/8/8/8/8/8/K6k x - - 0 1", "bad-turn"],
  ["8/8/8/8/8/8/8/K6k W - - 0 1", "bad-turn"],
  ["8/8/8/8/8/8/8/K6k w KQ - 0 1", "castling-mismatch"],
  ["r3k3/8/8/8/8/8/8/R3K3 w Kq - 0 1", "castling-mismatch"],
  ["4k3/8/8/8/8/8/8/R3K3 w KQ - 0 1", "castling-mismatch"],
  ["8/8/8/8/8/8/8/K6k w KK - 0 1", "bad-castling"],
  ["8/8/8/8/8/8/8/K6k w X - 0 1", "bad-castling"],
  ["8/8/8/8/8/8/8/K6k w -- - 0 1", "bad-castling"],
  ["7k/8/8/8/8/8/8/K7 w - e4 0 1", "bad-en-passant"],
  ["7k/8/8/8/8/8/8/K7 w - e6 0 1", "bad-en-passant"],
  ["7k/8/8/8/8/8/8/K7 b - e3 0 1", "bad-en-passant"],
  ["7k/8/8/4P3/8/8/8/K7 w - e6 0 1", "bad-en-passant"],
  ["7k/8/8/8/8/8/8/K7 w - z9 0 1", "bad-en-passant"],
  ["7k/8/8/8/8/8/8/K7 w - - x 1", "bad-halfmove"],
  ["7k/8/8/8/8/8/8/K7 w - - -1 1", "bad-halfmove"],
  ["7k/8/8/8/8/8/8/K7 w - - 0 0", "bad-fullmove"],
  ["7k/8/8/8/8/8/8/K7 w - - 0 x", "bad-fullmove"],
  ["7k/8/8/8/8/8/8/K7 w - - 1.5 1", "bad-halfmove"],
];

describe("fen validation", () => {
  it("has at least 20 malformed cases", () => {
    expect(MALFORMED.length).toBeGreaterThanOrEqual(20);
  });

  it.each(MALFORMED)("rejects %j with %s", (fen, code) => {
    const result = parseFen(fen);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe(code);
  });

  it("never throws on garbage", () => {
    for (const garbage of ["\u0000", "////", "w w w w w w", "💥 💥 💥 💥 💥 💥"]) {
      expect(() => parseFen(garbage)).not.toThrow();
    }
  });

  it("accepts a plausible en passant square for either side", () => {
    expect(mustParse("7k/8/8/3pP3/8/8/8/7K w - d6 0 3").ep).toBe(43);
    expect(mustParse("7k/8/8/8/3Pp3/8/8/7K b - d3 0 3").ep).toBe(19);
  });
});
