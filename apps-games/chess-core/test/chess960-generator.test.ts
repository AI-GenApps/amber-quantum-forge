import { describe, expect, it } from "vitest";
import {
  CHESS960_COUNT,
  CHESS960_STANDARD_INDEX,
  chess960Fen,
  chess960IndexOf,
  chess960Layout,
  randomChess960Index,
  seededChess960Index,
} from "../src/chess960";
import { parseFen, START_FEN, toFen } from "../src/fen";
import { legalMoves } from "../src/movegen";
import { mulberry32 } from "../src/rng";

const ALL = Array.from({ length: CHESS960_COUNT }, (_, index) => index);

describe("Chess960 start generator", () => {
  it("makes 960 distinct layouts", () => {
    expect(new Set(ALL.map(chess960Layout)).size).toBe(960);
    expect(new Set(ALL.map(chess960Fen)).size).toBe(960);
  });

  it("keeps the right pieces, opposite-colour bishops and the king between the rooks", () => {
    for (const index of ALL) {
      const layout = chess960Layout(index);
      expect(layout.split("").sort().join("")).toBe("BBKNNQRR");
      const bishops = [...layout].flatMap((letter, file) => (letter === "B" ? [file] : []));
      expect((bishops[0] ?? 0) % 2).not.toBe((bishops[1] ?? 0) % 2);
      const king = layout.indexOf("K");
      expect(layout.indexOf("R")).toBeLessThan(king);
      expect(layout.lastIndexOf("R")).toBeGreaterThan(king);
    }
  });

  it("numbers the classical setup 518 and returns the classical start FEN for it", () => {
    expect(CHESS960_STANDARD_INDEX).toBe(518);
    expect(chess960Layout(518)).toBe("RNBQKBNR");
    expect(chess960Fen(518)).toBe(START_FEN);
    expect(chess960IndexOf("RNBQKBNR")).toBe(518);
  });

  it("follows the Scharnagl numbering at its published anchors", () => {
    expect(chess960Layout(0)).toBe("BBQNNRKR");
    expect(chess960Layout(959)).toBe("RKRNNQBB");
    expect(chess960Layout(1)).toBe("BQNBNRKR");
  });

  it("round trips layout to index and rejects invalid layouts", () => {
    for (const index of ALL) expect(chess960IndexOf(chess960Layout(index))).toBe(index);
    expect(chess960IndexOf("RRKQNNBB")).toBe(-1);
    expect(chess960IndexOf("BBBBBBBB")).toBe(-1);
  });

  it("rejects out-of-range indexes", () => {
    for (const bad of [-1, 960, 1.5, Number.NaN])
      expect(() => chess960Layout(bad)).toThrow(RangeError);
  });

  it("mirrors the layout for Black, keeps pawns on ranks 2 and 7, and starts with full rights", () => {
    for (const index of ALL) {
      const fen = chess960Fen(index);
      const [placement = "", side = "", rights = "", ep = ""] = fen.split(" ");
      const ranks = placement.split("/");
      expect(ranks[0]).toBe(chess960Layout(index).toLowerCase());
      expect(ranks[7]).toBe(chess960Layout(index));
      expect(ranks[1]).toBe("pppppppp");
      expect(ranks[6]).toBe("PPPPPPPP");
      expect([side, ep]).toEqual(["w", "-"]);
      expect(rights).toMatch(/^(KQkq|[A-H]{2}[a-h]{2})$/);
    }
  });

  it("produces FENs that parse, round trip and have legal moves", () => {
    for (const index of ALL) {
      const fen = chess960Fen(index);
      const parsed = parseFen(fen);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) continue;
      expect(toFen(parsed.position)).toBe(fen);
      expect(parsed.position.castling).toBe(15);
      expect(legalMoves(parsed.position).length).toBeGreaterThanOrEqual(18);
    }
  });

  it("chooses reproducibly from a seed and covers the range from an Rng", () => {
    expect(seededChess960Index(42)).toBe(seededChess960Index(42));
    const rng = mulberry32(1);
    const seen = new Set(Array.from({ length: 4000 }, () => randomChess960Index(rng)));
    expect(seen.size).toBeGreaterThan(900);
    for (const index of seen) expect(index).toBeGreaterThanOrEqual(0);
    for (const index of seen) expect(index).toBeLessThan(960);
  });
});
