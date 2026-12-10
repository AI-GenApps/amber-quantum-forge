import { describe, expect, it } from "vitest";
import { coordinate } from "../src/content/coords";
import {
  both,
  mirrorFiles,
  swapColours,
  transformCoordinate,
  transformFen,
  transformMove,
  transformSide,
  transformSquare,
} from "../src/content/symmetry";
import { SYMMETRIES, type Symmetry } from "../src/content/types";
import { parseFen, toFen } from "../src/fen";
import { legalMoves } from "../src/movegen";
import { BLACK, createMove, WHITE } from "../src/types";

const SAMPLES = [
  "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
  "8/1R2p3/K7/2k5/pP3B2/8/8/rn6 b - b3 0 1",
  "8/6Pp/4K2k/7r/8/4n1R1/8/8 w - - 0 1",
  "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 3",
];

describe("symmetry transforms", () => {
  it("mirrors the placement and the en passant file", () => {
    expect(mirrorFiles("8/1R2p3/K7/2k5/pP3B2/8/8/rn6 b - b3 0 1")).toBe(
      "8/3p2R1/7K/5k2/2B3Pp/8/8/6nr b - g3 0 1",
    );
  });

  it("swaps colours, flips ranks and the side to move", () => {
    expect(swapColours("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1")).toBe(
      "3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1",
    );
    expect(swapColours("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 3")).toBe(
      "4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 3",
    );
  });

  it("composes mirror and swap into both", () => {
    for (const fen of SAMPLES) {
      expect(both(fen)).toBe(mirrorFiles(swapColours(fen)));
      expect(both(fen)).toBe(swapColours(mirrorFiles(fen)));
    }
  });

  it.each(SYMMETRIES)("%s is an involution on FEN, squares and moves", (symmetry: Symmetry) => {
    for (const fen of SAMPLES)
      expect(transformFen(transformFen(fen, symmetry), symmetry)).toBe(fen);
    for (let square = 0; square < 64; square++) {
      expect(transformSquare(transformSquare(square, symmetry), symmetry)).toBe(square);
    }
    const move = createMove(12, 28, 0, 2);
    expect(transformMove(transformMove(move, symmetry), symmetry)).toEqual(move);
    expect(transformSide(transformSide(WHITE, symmetry), symmetry)).toBe(WHITE);
    expect(transformCoordinate(transformCoordinate("e7e8q", symmetry), symmetry)).toBe("e7e8q");
  });

  it("flips the side only for colour swaps", () => {
    expect(transformSide(WHITE, "mirror")).toBe(WHITE);
    expect(transformSide(WHITE, "swap")).toBe(BLACK);
    expect(transformSide(BLACK, "both")).toBe(WHITE);
  });

  it("keeps every variant legal and maps the legal moves one to one", () => {
    for (const fen of SAMPLES) {
      const base = parseFen(fen);
      if (!base.ok) throw new Error(fen);
      const baseMoves = legalMoves(base.position).map(coordinate).sort();
      for (const symmetry of SYMMETRIES) {
        const variant = parseFen(transformFen(fen, symmetry));
        expect({ fen, symmetry, ok: variant.ok }).toEqual({ fen, symmetry, ok: true });
        if (!variant.ok) continue;
        expect(toFen(variant.position)).toBe(transformFen(fen, symmetry));
        const mapped = baseMoves.map((move) => transformCoordinate(move, symmetry)).sort();
        expect(legalMoves(variant.position).map(coordinate).sort()).toEqual(mapped);
      }
    }
  });

  it("refuses positions that carry castling rights", () => {
    expect(() => transformFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "mirror")).toThrow(
      RangeError,
    );
  });
});
