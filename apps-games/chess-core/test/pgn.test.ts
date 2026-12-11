import { describe, expect, it } from "vitest";
import { START_FEN } from "../src/fen";
import type { Game } from "../src/game";
import { exportPgn, importPgn } from "../src/pgn";
import { MoveFlag } from "../src/types";
import { playScript, randomGame } from "./helpers/positions";

const PROMOTION_FEN = "7k/P7/8/8/8/8/8/K7 w - - 0 1";

const GAMES: readonly (readonly [string, () => Game])[] = [
  ["fool's mate", () => playScript(undefined, ["f3", "e5", "g4", "Qh4#"])],
  [
    "scholar's mate",
    () => playScript(undefined, ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"]),
  ],
  [
    "en passant and castling",
    () =>
      playScript(undefined, [
        "e4",
        "Nf6",
        "e5",
        "d5",
        "exd6",
        "exd6",
        "Nf3",
        "Nc6",
        "Be2",
        "Be7",
        "O-O",
        "O-O",
      ]),
  ],
  ["promotion from a FEN", () => playScript(PROMOTION_FEN, ["a8=Q+", "Kh7", "Qa7+", "Kh6", "Qg1"])],
  ["underpromotion", () => playScript("8/P5k1/8/8/8/8/8/K6R w - - 0 1", ["a8=N", "Kf6", "Nb6"])],
  ["random game 1", () => randomGame(101, 260)],
  ["random game 2", () => randomGame(102, 260)],
  ["random game 3", () => randomGame(103, 260)],
  ["random game 4", () => randomGame(104, 400)],
  ["random game 5", () => randomGame(105, 400)],
];

const sans = (game: Game): string[] => game.history().map((entry) => entry.san);

describe("PGN round trip", () => {
  it("covers ten games", () => {
    expect(GAMES.length).toBe(10);
  });

  it.each(GAMES)("%s", (_name, build) => {
    const game = build();
    const text = exportPgn(game, { tags: { White: "Ann", Black: "Bo", Date: "2026.12.10" } });
    const imported = importPgn(text);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(sans(imported.game)).toEqual(sans(game));
    expect(imported.game.fen()).toBe(game.fen());
    expect(imported.result).toBe(game.result());
    expect(imported.tags.White).toBe("Ann");
  });

  it("covers a promotion, castling, en passant and a mate", () => {
    const all = GAMES.flatMap(([, build]) => build().history());
    expect(all.some((entry) => entry.move.promotion !== 0)).toBe(true);
    expect(all.some((entry) => entry.move.flags & MoveFlag.Castle)).toBe(true);
    expect(all.some((entry) => entry.move.flags & MoveFlag.EnPassant)).toBe(true);
    expect(all.some((entry) => entry.san.endsWith("#"))).toBe(true);
  });
});

describe("PGN export", () => {
  it("writes the seven tag roster, then the movetext and the result", () => {
    const text = exportPgn(playScript(undefined, ["f3", "e5", "g4", "Qh4#"]));
    const lines = text.split("\n");
    expect(lines.slice(0, 7).map((line) => line.split(" ")[0])).toEqual([
      "[Event",
      "[Site",
      "[Date",
      "[Round",
      "[White",
      "[Black",
      "[Result",
    ]);
    expect(text).toContain('[Result "0-1"]');
    expect(text).toContain("1. f3 e5 2. g4 Qh4# 0-1");
    expect(text).not.toContain("[FEN");
  });

  it("adds SetUp and FEN for a custom start and numbers a black first move", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 7";
    const text = exportPgn(playScript(fen, ["Kd7", "e4"]));
    expect(text).toContain('[SetUp "1"]');
    expect(text).toContain(`[FEN "${fen}"]`);
    expect(text).toContain("7... Kd7 8. e4 *");
  });

  it("wraps long movetext", () => {
    const text = exportPgn(randomGame(7, 120), { width: 60 });
    const body = text.split("\n\n")[1] ?? "";
    for (const line of body.split("\n")) expect(line.length).toBeLessThanOrEqual(60);
  });

  it("lets the caller record a resignation result", () => {
    const text = exportPgn(playScript(undefined, ["e4", "e5"]), { result: "1-0" });
    expect(text).toContain('[Result "1-0"]');
    expect(text.trim().endsWith("1-0")).toBe(true);
  });

  it("starts from the standard position without extra tags", () => {
    expect(exportPgn(playScript(undefined, []))).not.toContain(START_FEN);
  });
});

describe("PGN import", () => {
  it("ignores comments, NAGs, variations and line comments", () => {
    const text = `[Event "Test"]

1. e4 {best by test} e5 $1 2. Nf3 (2. f4 exf4 (2... d5 3. exd5) 3. Nf3) 2... Nc6 ; rest of line
3. Bb5 a6!? 1/2-1/2`;
    const result = importPgn(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(sans(result.game)).toEqual(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6"]);
    expect(result.result).toBe("1/2-1/2");
    expect(result.tags.Event).toBe("Test");
  });

  it("reads a result tag when the movetext has no result", () => {
    const result = importPgn('[Result "0-1"]\n\n1. e4 e5');
    expect(result.ok && result.result).toBe("0-1");
  });

  it("handles a custom FEN", () => {
    const result = importPgn(`[SetUp "1"]\n[FEN "${PROMOTION_FEN}"]\n\n1. a8=Q+ Kh7 *`);
    expect(result.ok).toBe(true);
    if (result.ok) expect(sans(result.game)).toEqual(["a8=Q+", "Kh7"]);
  });

  it("accepts movetext without tags and numbers glued to moves", () => {
    const result = importPgn("1.e4 e5 2.Nf3");
    expect(result.ok && sans(result.game)).toEqual(["e4", "e5", "Nf3"]);
  });

  const MALFORMED: readonly (readonly [string, string])[] = [
    ['[Event "unterminated\n\n1. e4 *', "bad-tag"],
    ["[Event]\n\n1. e4 *", "bad-tag"],
    ["1. e4 {never closed e5 *", "unterminated"],
    ["1. e4 (1. d4 e5 *", "unterminated"],
    ["1. e4 e5) 2. Nf3 *", "unterminated"],
    ["1. e4 e5 2. Ke2 Ke7 3. Qh5 Qh4 4. Qxh7 *", "illegal-move"],
    ["1. e5 *", "illegal-move"],
    ['[FEN "not a fen"]\n\n1. e4 *', "bad-fen"],
  ];

  it.each(MALFORMED)("rejects %j", (text, code) => {
    const result = importPgn(text);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe(code);
  });

  it("reports the failing ply", () => {
    const result = importPgn("1. e4 e5 2. Qh8 *");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.ply).toBe(3);
  });
});
