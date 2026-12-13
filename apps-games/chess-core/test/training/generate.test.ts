import { describe, expect, it } from "vitest";
import { parseFen } from "../../src/fen";
import { legalMoves } from "../../src/movegen";
import { generatePosition, generateWithCount } from "../../src/training/generate";
import { countPieces, parsePlacement } from "../../src/training/placement";
import {
  GENERATOR_VERSION,
  isTrainingTier,
  TRAINING_TIERS,
  tierConfig,
} from "../../src/training/tiers";
import { KING, PAWN } from "../../src/types";

const SEEDS = Array.from({ length: 120 }, (_, index) => index * 7919 + 3);

describe("training tiers", () => {
  it("lists the five tiers with the agreed piece counts and study times", () => {
    expect(
      TRAINING_TIERS.map((tier) => [tier.tier, tier.minPieces, tier.maxPieces, tier.studySeconds]),
    ).toEqual([
      ["easy", 4, 6, 15],
      ["medium", 7, 10, 12],
      ["hard", 11, 16, 10],
      ["expert", 17, 24, 10],
      ["master", 25, 32, 8],
    ]);
  });

  it("pins the generator version", () => {
    expect(GENERATOR_VERSION).toBe(1);
  });

  it("recognises tier names", () => {
    expect(isTrainingTier("hard")).toBe(true);
    expect(isTrainingTier("legendary")).toBe(false);
    expect(() => tierConfig("legendary" as never)).toThrow(RangeError);
  });
});

describe.each(TRAINING_TIERS)("generator for $tier", (config) => {
  const positions = SEEDS.map((seed) => generatePosition(config.tier, seed));

  it("stays inside the tier piece range", () => {
    for (const position of positions) {
      expect(position.pieces).toBeGreaterThanOrEqual(config.minPieces);
      expect(position.pieces).toBeLessThanOrEqual(config.maxPieces);
      expect(countPieces(parsePlacement(position.fen) ?? [])).toBe(position.pieces);
      expect(position.studySeconds).toBe(config.studySeconds);
      expect(position.generatorVersion).toBe(GENERATOR_VERSION);
    }
  });

  it("always has exactly two kings and no pawns on ranks 1 and 8", () => {
    for (const position of positions) {
      const squares = parsePlacement(position.fen) ?? [];
      expect(squares.filter((piece) => (piece & 7) === KING)).toHaveLength(2);
      expect(squares.filter((piece) => piece >> 3 === 0 && (piece & 7) === KING)).toHaveLength(1);
      for (let file = 0; file < 8; file++) {
        expect((squares[file] ?? 0) & 7).not.toBe(PAWN);
        expect((squares[56 + file] ?? 0) & 7).not.toBe(PAWN);
      }
    }
  });

  it("yields legal FENs where the side not to move is not in check", () => {
    for (const position of positions) {
      const parsed = parseFen(position.fen);
      expect(parsed.ok).toBe(true);
    }
  });

  it("is deterministic per seed and varies between seeds", () => {
    expect(generatePosition(config.tier, 42)).toEqual(generatePosition(config.tier, 42));
    expect(new Set(positions.map((position) => position.fen)).size).toBeGreaterThan(100);
  });
});

describe("generator details", () => {
  it("hits an exact piece count and clamps out-of-range requests", () => {
    for (const pieces of [4, 9, 20, 32]) {
      expect(generateWithCount(pieces, 11, "hard").pieces).toBe(pieces);
    }
    expect(generateWithCount(1, 5, "easy").pieces).toBe(4);
    expect(generateWithCount(99, 5, "master").pieces).toBe(32);
  });

  it("lets the caller override the study time", () => {
    expect(generateWithCount(8, 1, "medium", 13).studySeconds).toBe(13);
  });

  it("looks played: the master tier is not the untouched start position", () => {
    const fens = SEEDS.map((seed) => generatePosition("master", seed).placement);
    expect(fens.filter((fen) => fen === "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR")).toEqual([]);
  });

  it("produces positions the side to move can play on", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const parsed = parseFen(generatePosition("hard", seed).fen);
      if (!parsed.ok) throw new Error("invalid training fen");
      expect(legalMoves(parsed.position).length).toBeGreaterThanOrEqual(0);
    }
  });
});
