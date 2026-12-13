import { describe, expect, it } from "vitest";
import { parseFen, START_FEN } from "../src/fen";
import {
  buildHandicapFen,
  HANDICAP_PRESETS,
  handicapPresetFen,
  handicapPresetSquares,
  isHandicapRemovable,
} from "../src/handicap";
import { legalMoves } from "../src/movegen";
import { BLACK, parseSquare, WHITE } from "../src/types";

const sq = (name: string): number => parseSquare(name) ?? -1;
const squares = (...names: string[]): number[] => names.map(sq);

const fenOf = (removed: readonly number[]): string => buildHandicapFen(removed);

describe("handicap start positions", () => {
  it("returns the standard start when nothing is removed", () => {
    expect(fenOf([])).toBe(START_FEN);
  });

  it("noEdgePawns takes the a and h pawns", () => {
    expect(handicapPresetFen("noEdgePawns", WHITE)).toBe(
      "rnbqkbnr/pppppppp/8/8/8/8/1PPPPPP1/RNBQKBNR w KQkq - 0 1",
    );
    expect(handicapPresetFen("noEdgePawns", BLACK)).toBe(
      "rnbqkbnr/1pppppp1/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    );
    expect(handicapPresetFen("noEdgePawns", "both")).toBe(
      "rnbqkbnr/1pppppp1/8/8/8/8/1PPPPPP1/RNBQKBNR w KQkq - 0 1",
    );
  });

  it("noRooks takes both rooks and their castling rights", () => {
    expect(handicapPresetFen("noRooks", WHITE)).toBe(
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBN1 w kq - 0 1",
    );
    expect(handicapPresetFen("noRooks", BLACK)).toBe(
      "1nbqkbn1/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQ - 0 1",
    );
    expect(handicapPresetFen("noRooks", "both")).toBe(
      "1nbqkbn1/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBN1 w - - 0 1",
    );
  });

  it("noQueen keeps every castling right", () => {
    expect(handicapPresetFen("noQueen", WHITE)).toBe(
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1",
    );
    expect(handicapPresetFen("noQueen", "both")).toBe(
      "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1",
    );
  });

  it("noBishopsAndRooks takes both bishops and both rooks", () => {
    expect(handicapPresetFen("noBishopsAndRooks", WHITE)).toBe(
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1N1QK1N1 w kq - 0 1",
    );
    expect(handicapPresetFen("noBishopsAndRooks", "both")).toBe(
      "1n1qk1n1/pppppppp/8/8/8/8/PPPPPPPP/1N1QK1N1 w - - 0 1",
    );
  });

  it("lists the squares of every preset", () => {
    expect(handicapPresetSquares("noEdgePawns", "both")).toEqual(squares("a2", "h2", "a7", "h7"));
    expect(handicapPresetSquares("noBishopsAndRooks", BLACK)).toEqual(
      squares("a8", "c8", "f8", "h8"),
    );
    expect(handicapPresetSquares("noQueen", WHITE)).toEqual(squares("d1"));
    expect(HANDICAP_PRESETS).toHaveLength(4);
  });

  it("every preset on every side gives a playable, parseable position", () => {
    for (const preset of HANDICAP_PRESETS) {
      for (const side of [WHITE, BLACK, "both"] as const) {
        const parsed = parseFen(handicapPresetFen(preset, side));
        expect(parsed.ok).toBe(true);
        if (parsed.ok) expect(legalMoves(parsed.position).length).toBeGreaterThan(0);
      }
    }
  });

  it("supports custom removals and drops only the right castling right", () => {
    const fen = fenOf(squares("a1", "g8", "d7", "b2"));
    expect(fen).toBe("rnbqkb1r/ppp1pppp/8/8/8/8/P1PPPPPP/1NBQKBNR w Kkq - 0 1");
    expect(parseFen(fen).ok).toBe(true);
  });

  it("removes a single rook right at a time", () => {
    expect(fenOf(squares("h1")).split(" ")[2]).toBe("Qkq");
    expect(fenOf(squares("a8")).split(" ")[2]).toBe("KQk");
    expect(fenOf(squares("a1", "h1", "a8", "h8")).split(" ")[2]).toBe("-");
  });

  it("never removes a king and ignores empty or invalid squares", () => {
    expect(isHandicapRemovable(sq("e1"))).toBe(false);
    expect(isHandicapRemovable(sq("e8"))).toBe(false);
    expect(isHandicapRemovable(sq("e4"))).toBe(false);
    expect(isHandicapRemovable(sq("d1"))).toBe(true);
    expect(fenOf(squares("e1", "e8", "e4"))).toBe(START_FEN);
    expect(fenOf([-3, 64, 1.5, Number.NaN])).toBe(START_FEN);
    const everything = Array.from({ length: 64 }, (_, square) => square);
    const lone = fenOf(everything);
    expect(lone).toBe("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
    expect(parseFen(lone).ok).toBe(true);
  });

  it("treats duplicates as one removal", () => {
    expect(fenOf(squares("d1", "d1"))).toBe(handicapPresetFen("noQueen", WHITE));
  });
});
