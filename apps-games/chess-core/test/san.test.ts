import { describe, expect, it } from "vitest";
import { createPosition, toFen } from "../src/fen";
import { legalMoves } from "../src/movegen";
import { parseSan, toSan } from "../src/san";
import { sameMove } from "../src/types";
import { MATE_IN_ONE, mustParse, PERFT_SUITE, randomPlayout } from "./helpers/positions";

const roundTripFens = (): string[] => {
  const fens = [...Object.values(PERFT_SUITE), ...MATE_IN_ONE];
  for (const seed of [21, 22, 23, 24]) {
    const positions = randomPlayout(seed, 80, createPosition());
    for (let i = 10; i < positions.length; i += 9) {
      const position = positions[i];
      if (position) fens.push(toFen(position));
    }
  }
  return fens;
};

describe("SAN round trip", () => {
  const fens = roundTripFens().slice(0, 40);

  it("covers at least 25 positions", () => {
    expect(fens.length).toBeGreaterThanOrEqual(25);
  });

  it.each(fens)("every legal move round trips in %s", (fen) => {
    const position = mustParse(fen);
    const moves = legalMoves(position);
    const names = new Set<string>();
    for (const move of moves) {
      const san = toSan(position, move);
      expect(names.has(san)).toBe(false);
      names.add(san);
      const parsed = parseSan(position, san);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) expect(sameMove(parsed.move, move)).toBe(true);
    }
    expect(toFen(position)).toBe(fen);
  });
});

const san = (fen: string, from: number, to: number, promotion = 0): string => {
  const position = mustParse(fen);
  const move = legalMoves(position).find(
    (candidate) =>
      candidate.from === from && candidate.to === to && candidate.promotion === promotion,
  );
  if (!move) throw new Error("move not found");
  return toSan(position, move);
};

describe("SAN output", () => {
  it("disambiguates by file", () => {
    const fen = "4k3/8/8/8/8/8/4K3/R6R w - - 0 1";
    expect(san(fen, 0, 3)).toBe("Rad1");
    expect(san(fen, 7, 3)).toBe("Rhd1");
  });

  it("disambiguates by rank", () => {
    const fen = "4k3/8/8/R7/8/8/8/R3K3 w - - 0 1";
    expect(san(fen, 0, 16)).toBe("R1a3");
    expect(san(fen, 32, 16)).toBe("R5a3");
  });

  it("disambiguates by full square", () => {
    const fen = "6k1/8/8/8/4K3/Q7/8/Q6Q w - - 0 1";
    expect(san(fen, 0, 2)).toBe("Qa1c1");
    expect(san(fen, 16, 2)).toBe("Q3c1");
    expect(san(fen, 7, 2)).toBe("Qhc1");
  });

  it("omits disambiguation when only one piece can move there", () => {
    expect(san("4k3/8/8/8/8/8/8/R3K3 w - - 0 1", 0, 3)).toBe("Rd1");
  });

  it("adds check and mate suffixes", () => {
    expect(san("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", 0, 56)).toBe("Ra8#");
    expect(san("4k3/8/8/8/8/8/8/R3K3 w - - 0 1", 0, 56)).toBe("Ra8+");
  });

  it("writes castling", () => {
    const fen = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
    expect(san(fen, 4, 6)).toBe("O-O");
    expect(san(fen, 4, 2)).toBe("O-O-O");
  });

  it("writes castling with check", () => {
    expect(san("5k2/8/8/8/8/8/8/4K2R w K - 0 1", 4, 6)).toBe("O-O+");
  });

  it("writes promotion with capture and check", () => {
    const fen = "3r4/4P3/8/8/8/8/8/3k3K w - - 0 1";
    expect(san(fen, 52, 59, 5)).toBe("exd8=Q+");
    expect(san(fen, 52, 60, 2)).toBe("e8=N");
  });
});

describe("SAN parsing", () => {
  const start = createPosition();

  it("accepts castling spellings, marks and optional symbols", () => {
    const castle = mustParse("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    expect(parseSan(castle, "0-0").ok).toBe(true);
    expect(parseSan(castle, "O-O+").ok).toBe(true);
    expect(parseSan(start, "Nf3+").ok).toBe(true);
    expect(parseSan(start, "e4!").ok).toBe(true);
    expect(parseSan(start, "Nf3?!").ok).toBe(true);
    expect(parseSan(start, "  e4  ").ok).toBe(true);
    expect(parseSan(mustParse("k7/8/8/3pP3/8/8/8/7K w - d6 0 1"), "exd6 e.p.").ok).toBe(true);
  });

  it("accepts a missing capture mark and a missing disambiguation", () => {
    const position = mustParse("k7/8/8/3p4/4P3/8/8/7K w - - 0 1");
    expect(parseSan(position, "ed5").ok).toBe(true);
    expect(parseSan(position, "exd5").ok).toBe(true);
    expect(parseSan(mustParse("4k3/8/8/8/8/8/8/R3K3 w - - 0 1"), "Rad1").ok).toBe(true);
    expect(parseSan(mustParse("4k3/8/8/8/8/8/8/R3K3 w - - 0 1"), "Rd1").ok).toBe(true);
  });

  it("rejects illegal moves with a typed error", () => {
    for (const text of ["e5", "Nf4", "Ke2", "Bb5", "O-O"]) {
      const result = parseSan(start, text);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("illegal");
    }
  });

  it("rejects ambiguous moves", () => {
    const result = parseSan(mustParse("4k3/8/8/8/8/8/4K3/R6R w - - 0 1"), "Rd1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("ambiguous");
  });

  it("rejects bad syntax and missing promotion", () => {
    const syntax = parseSan(start, "hello");
    expect(syntax.ok).toBe(false);
    if (!syntax.ok) expect(syntax.error.code).toBe("syntax");
    const promotion = parseSan(mustParse("k7/4P3/8/8/8/8/8/7K w - - 0 1"), "e8");
    expect(promotion.ok).toBe(false);
    if (!promotion.ok) expect(promotion.error.code).toBe("promotion-required");
  });
});
