import {
  BLACK,
  CHESS960_COUNT,
  chess960Layout,
  createGame,
  parseFen,
  pieceColor,
  pieceType,
  QUEEN,
  START_FEN,
  WHITE,
} from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import {
  EMPTY_REMOVED,
  handicapOf,
  presetActive,
  removedCount,
  shuffledId,
  startFenOf,
  togglePreset,
  toggleSquare,
} from "../../src/screens/passplay/setup-state";

const board = (fen: string): Uint8Array => {
  const parsed = parseFen(fen);
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.position.board;
};

describe("balance game presets", () => {
  it("clears the preset squares of one side and puts them back when switched off", () => {
    const noQueen = togglePreset(EMPTY_REMOVED, "noQueen", WHITE);
    expect([...noQueen]).toEqual([3]);
    expect(presetActive(noQueen, "noQueen", WHITE)).toBe(true);
    expect(presetActive(noQueen, "noQueen", BLACK)).toBe(false);
    expect(togglePreset(noQueen, "noQueen", WHITE).size).toBe(0);
  });

  it("covers the four presets for either side", () => {
    const cases = [
      ["noEdgePawns", [8, 15], [48, 55]],
      ["noRooks", [0, 7], [56, 63]],
      ["noQueen", [3], [59]],
      ["noBishopsAndRooks", [0, 2, 5, 7], [56, 58, 61, 63]],
    ] as const;
    for (const [preset, white, black] of cases) {
      expect([...togglePreset(EMPTY_REMOVED, preset, WHITE)].sort((a, b) => a - b)).toEqual(white);
      expect([...togglePreset(EMPTY_REMOVED, preset, BLACK)].sort((a, b) => a - b)).toEqual(black);
    }
  });

  it("combines presets of both sides into one start position", () => {
    let removed = togglePreset(EMPTY_REMOVED, "noQueen", WHITE);
    removed = togglePreset(removed, "noRooks", BLACK);
    expect(removedCount(removed, WHITE)).toBe(1);
    expect(removedCount(removed, BLACK)).toBe(2);
    const squares = board(startFenOf("handicap", removed, 518));
    expect(squares[3]).toBe(0);
    expect(squares[59]).not.toBe(0);
    expect(squares[56]).toBe(0);
    expect(squares[63]).toBe(0);
    expect(handicapOf(removed)).toEqual({ white: ["d1"], black: ["a8", "h8"] });
  });
});

describe("start board editor", () => {
  it("removes and restores single pieces but never a king", () => {
    const gone = toggleSquare(EMPTY_REMOVED, 12);
    expect([...gone]).toEqual([12]);
    expect(toggleSquare(gone, 12).size).toBe(0);
    expect(toggleSquare(EMPTY_REMOVED, 4)).toBe(EMPTY_REMOVED);
    expect(toggleSquare(EMPTY_REMOVED, 60)).toBe(EMPTY_REMOVED);
    expect(toggleSquare(EMPTY_REMOVED, 30)).toBe(EMPTY_REMOVED);
  });

  it("drops castling rights of a removed rook and plays on from the result", () => {
    const fen = startFenOf("handicap", new Set([7, 56]), 518);
    expect(fen.split(" ")[2]).toBe("Qk");
    const game = createGame(fen);
    expect(game.play("e4").ok).toBe(true);
  });

  it("is the standard start for Standard and an untouched Balance Game", () => {
    expect(startFenOf("standard", new Set([3]), 5)).toBe(START_FEN);
    expect(startFenOf("handicap", EMPTY_REMOVED, 5)).toBe(START_FEN);
  });
});

describe("chess960 shuffle", () => {
  it("never repeats the number on screen and stays in range", () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const next = shuffledId(seed % CHESS960_COUNT, seed * 2654435761);
      expect(next).not.toBe(seed % CHESS960_COUNT);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThan(CHESS960_COUNT);
    }
  });

  it("produces legal Chess960 starts: mirrored rank, opposite-coloured bishops, king between the rooks", () => {
    for (let id = 0; id < CHESS960_COUNT; id += 37) {
      const layout = chess960Layout(id);
      const squares = board(startFenOf("chess960", EMPTY_REMOVED, id));
      const bishops = [...layout].flatMap((letter, file) => (letter === "B" ? [file] : []));
      expect((bishops[0] ?? 0) % 2).not.toBe((bishops[1] ?? 0) % 2);
      expect(layout.indexOf("R")).toBeLessThan(layout.indexOf("K"));
      expect(layout.lastIndexOf("R")).toBeGreaterThan(layout.indexOf("K"));
      for (let file = 0; file < 8; file += 1) {
        expect(pieceType(squares[file] ?? 0)).toBe(pieceType(squares[56 + file] ?? 0));
        expect(pieceColor(squares[file] ?? 0)).toBe(WHITE);
        expect(pieceColor(squares[56 + file] ?? 0)).toBe(BLACK);
        expect(pieceType(squares[8 + file] ?? 0)).toBe(1);
        expect(pieceType(squares[48 + file] ?? 0)).toBe(1);
      }
      expect([...layout].filter((letter) => letter === "Q")).toHaveLength(1);
      expect(pieceType(squares[layout.indexOf("Q")] ?? 0)).toBe(QUEEN);
    }
  });
});
