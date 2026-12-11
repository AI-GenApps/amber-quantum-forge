import { describe, expect, it } from "vitest";
import { toFen } from "../src/fen";
import { createGame } from "../src/game";
import { legalMoves } from "../src/movegen";
import { makeMove } from "../src/position";
import { parseSan } from "../src/san";
import { MoveFlag, squareName } from "../src/types";
import { destinations, mustParse } from "./helpers/positions";

type Row = readonly [name: string, fen: string, from: string, to: readonly string[]];

const PROMO = (square: string) => [square, square, square, square];

const MOVES: readonly Row[] = [
  [
    "knight in the open",
    "7k/8/8/8/3N4/8/8/7K w - - 0 1",
    "d4",
    ["b3", "b5", "c2", "c6", "e2", "e6", "f3", "f5"],
  ],
  ["knight in the corner", "k7/8/8/8/8/8/8/N6K w - - 0 1", "a1", ["b3", "c2"]],
  ["knight blocked by own pawns", "k7/8/8/8/8/1P1P4/2P5/N6K w - - 0 1", "a1", []],
  [
    "bishop in the open",
    "8/8/8/7k/3B4/8/8/7K w - - 0 1",
    "d4",
    ["a1", "a7", "b2", "b6", "c3", "c5", "e3", "e5", "f2", "f6", "g1", "g7", "h8"],
  ],
  ["bishop blocked by own pawn", "k7/8/8/8/8/2P5/8/B6K w - - 0 1", "a1", ["b2"]],
  ["bishop captures and stops", "k7/8/8/8/3p4/8/8/B6K w - - 0 1", "a1", ["b2", "c3", "d4"]],
  [
    "rook in the open",
    "k7/8/8/8/3R4/8/8/7K w - - 0 1",
    "d4",
    ["a4", "b4", "c4", "d1", "d2", "d3", "d5", "d6", "d7", "d8", "e4", "f4", "g4", "h4"],
  ],
  [
    "rook blocked by own pieces",
    "k7/8/8/8/8/8/P7/R6K w - - 0 1",
    "a1",
    ["b1", "c1", "d1", "e1", "f1", "g1"],
  ],
  [
    "rook captures at the end of the rank",
    "1k6/8/8/8/8/8/8/R5nK w - - 0 1",
    "a1",
    ["a2", "a3", "a4", "a5", "a6", "a7", "a8", "b1", "c1", "d1", "e1", "f1", "g1"],
  ],
  [
    "queen in the open",
    "k7/8/8/8/3Q4/8/8/7K w - - 0 1",
    "d4",
    [
      "a1",
      "a4",
      "a7",
      "b2",
      "b4",
      "b6",
      "c3",
      "c4",
      "c5",
      "d1",
      "d2",
      "d3",
      "d5",
      "d6",
      "d7",
      "d8",
      "e3",
      "e4",
      "e5",
      "f2",
      "f4",
      "f6",
      "g1",
      "g4",
      "g7",
      "h4",
      "h8",
    ],
  ],
  [
    "king in the open",
    "k7/8/8/8/4K3/8/8/8 w - - 0 1",
    "e4",
    ["d3", "d4", "d5", "e3", "e5", "f3", "f4", "f5"],
  ],
  ["king keeps away from the enemy king", "8/8/8/8/8/3k4/8/3K4 w - - 0 1", "d1", ["c1", "e1"]],
  ["king cannot step onto an attacked rank", "7k/8/8/8/8/8/r7/4K3 w - - 0 1", "e1", ["d1", "f1"]],
  ["king takes an undefended piece", "7k/8/8/8/8/8/4p3/4K3 w - - 0 1", "e1", ["d2", "e2", "f2"]],
  ["pawn single and double push", "k7/8/8/8/8/8/4P3/7K w - - 0 1", "e2", ["e3", "e4"]],
  ["pawn blocked at once", "k7/8/8/8/8/4n3/4P3/7K w - - 0 1", "e2", []],
  ["pawn double push blocked on the far square", "k7/8/8/8/4n3/8/4P3/7K w - - 0 1", "e2", ["e3"]],
  ["pawn captures and pushes", "k7/8/8/3p4/4P3/8/8/7K w - - 0 1", "e4", ["d5", "e5"]],
  ["pawn on the edge captures one way", "k7/8/8/1p6/P7/8/8/7K w - - 0 1", "a4", ["a5", "b5"]],
  ["pawn on the h file captures one way", "k7/8/8/6p1/7P/8/8/7K w - - 0 1", "h4", ["g5", "h5"]],
  ["pawn cannot capture straight ahead", "k7/8/8/4p3/4P3/8/8/7K w - - 0 1", "e4", []],
  ["advanced pawn only single push", "k7/8/8/4P3/8/8/8/7K w - - 0 1", "e5", ["e6"]],
  ["black pawn double push", "7k/4p3/8/8/8/8/8/K7 b - - 0 1", "e7", ["e5", "e6"]],
  ["black pawn captures and pushes", "7k/8/8/8/3p4/4P3/8/K7 b - - 0 1", "d4", ["d3", "e3"]],
  ["promotion to all four pieces", "k7/4P3/8/8/8/8/8/7K w - - 0 1", "e7", PROMO("e8")],
  [
    "promotion by capture and push",
    "k2r4/4P3/8/8/8/8/8/7K w - - 0 1",
    "e7",
    [...PROMO("d8"), ...PROMO("e8")].sort(),
  ],
  ["black promotion", "8/8/8/8/8/k7/3p4/K7 b - - 0 1", "d2", PROMO("d1")],
  ["en passant is available", "k7/8/8/3pP3/8/8/8/7K w - d6 0 1", "e5", ["d6", "e6"]],
  ["en passant is absent without the right", "k7/8/8/3pP3/8/8/8/7K w - - 0 1", "e5", ["e6"]],
  ["en passant for black", "7k/8/8/8/3Pp3/8/8/K7 b - d3 0 1", "e4", ["d3", "e3"]],
  ["en passant exposes a rank pin", "7k/8/8/K2pP2r/8/8/8/8 w - d6 0 1", "e5", ["e6"]],
  ["en passant by a diagonally pinned pawn", "k6b/8/8/3pP3/8/2K5/8/8 w - d6 0 1", "e5", []],
  [
    "pinned rook slides along the pin",
    "4k3/4r3/8/8/8/8/4R3/4K3 w - - 0 1",
    "e2",
    ["e3", "e4", "e5", "e6", "e7"],
  ],
  ["pinned knight cannot move", "4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1", "e2", []],
  [
    "pinned bishop slides along the diagonal",
    "4k3/8/8/8/1b6/8/3B4/4K3 w - - 0 1",
    "d2",
    ["b4", "c3"],
  ],
  ["pinned bishop on a file cannot move", "4k3/4r3/8/8/8/8/4B3/4K3 w - - 0 1", "e2", []],
  ["pinned pawn cannot push", "4k3/8/8/8/1b6/8/3P4/4K3 w - - 0 1", "d2", []],
  ["pinned pawn may capture the pinner", "4k3/8/8/8/1b6/2P5/8/4K3 w - - 0 1", "c3", ["b4"]],
  [
    "castling both sides",
    "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
    "e1",
    ["c1", "d1", "d2", "e2", "f1", "f2", "g1"],
  ],
  [
    "black castling both sides",
    "r3k2r/8/8/8/8/8/8/4K3 b kq - 0 1",
    "e8",
    ["c8", "d7", "d8", "e7", "f7", "f8", "g8"],
  ],
  [
    "short castling blocked by a piece",
    "r3k2r/8/8/8/8/8/8/R3KB1R w KQkq - 0 1",
    "e1",
    ["c1", "d1", "d2", "e2", "f2"],
  ],
  [
    "long castling blocked by a piece on b1",
    "r3k2r/8/8/8/8/8/8/RN2K2R w KQkq - 0 1",
    "e1",
    ["d1", "d2", "e2", "f1", "f2", "g1"],
  ],
  [
    "black short castling blocked",
    "r3k1nr/8/8/8/8/8/8/4K3 b kq - 0 1",
    "e8",
    ["c8", "d7", "d8", "e7", "f7", "f8"],
  ],
  [
    "castling through an attacked square",
    "r3k3/8/8/8/8/5r2/8/R3K2R w KQq - 0 1",
    "e1",
    ["c1", "d1", "d2", "e2"],
  ],
  [
    "castling onto an attacked square",
    "r3k3/8/8/8/8/6r1/8/R3K2R w KQq - 0 1",
    "e1",
    ["c1", "d1", "d2", "e2", "f1", "f2"],
  ],
  ["castling while in check", "4k3/8/8/8/4r3/8/8/R3K2R w KQ - 0 1", "e1", ["d1", "d2", "f1", "f2"]],
  [
    "long castling with an attacked rook path",
    "1r2k3/8/8/8/8/8/8/R3K3 w Q - 0 1",
    "e1",
    ["c1", "d1", "d2", "e2", "f1", "f2"],
  ],
  [
    "long castling through an attacked d1",
    "3rk3/8/8/8/8/8/8/R3K3 w Q - 0 1",
    "e1",
    ["e2", "f1", "f2"],
  ],
  ["check by a knight", "4k3/8/8/8/8/3n4/8/4K3 w - - 0 1", "e1", ["d1", "d2", "e2", "f1"]],
  ["evasion by capture or block", "4k3/8/8/8/4r3/2N5/8/4K3 w - - 0 1", "c3", ["e2", "e4"]],
  ["evasion by king move", "4k3/8/8/8/4r3/2N5/8/4K3 w - - 0 1", "e1", ["d1", "d2", "f1", "f2"]],
  ["double check leaves only the king", "4k3/8/8/8/8/2b5/Q7/4K2r w - - 0 1", "e1", ["e2", "f2"]],
  ["queen has no move in double check", "4k3/8/8/8/8/2b5/Q7/4K2r w - - 0 1", "a2", []],
];

describe("legal move table", () => {
  it.each(MOVES)("%s", (_name, fen, from, to) => {
    expect(destinations(mustParse(fen), from)).toEqual([...to]);
  });
});

type SanRow = readonly [name: string, fen: string, san: string, ok: boolean];
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const CASTLE = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";

const SAN_ROWS: readonly SanRow[] = [
  ["pawn push", START, "e4", true],
  ["pawn double push blocked square", START, "e5", false],
  ["knight development", START, "Nf3", true],
  ["knight to c3", START, "Nc3", true],
  ["knight onto own piece", START, "Nd2", false],
  ["bishop blocked", START, "Bc4", false],
  ["castling blocked at start", START, "O-O", false],
  ["castling short", CASTLE, "O-O", true],
  ["castling long", CASTLE, "O-O-O", true],
  ["zero castling", CASTLE, "0-0-0", true],
  ["king step", CASTLE, "Kd1", true],
  ["rook slide", CASTLE, "Rb1", true],
  ["promotion queen", "k7/4P3/8/8/8/8/8/7K w - - 0 1", "e8=Q", true],
  ["promotion knight", "k7/4P3/8/8/8/8/8/7K w - - 0 1", "e8=N", true],
  ["promotion without piece", "k7/4P3/8/8/8/8/8/7K w - - 0 1", "e8", false],
  ["promotion to king", "k7/4P3/8/8/8/8/8/7K w - - 0 1", "e8=K", false],
  ["promotion pawn mid board", START, "e4=Q", false],
  ["en passant capture", "k7/8/8/3pP3/8/8/8/7K w - d6 0 1", "exd6", true],
  ["en passant without right", "k7/8/8/3pP3/8/8/8/7K w - - 0 1", "exd6", false],
  ["capture of own piece", START, "Rxa2", false],
  ["pinned piece", "4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1", "Nc3", false],
  ["move into check", "7k/8/8/8/8/8/r7/4K3 w - - 0 1", "Ke2", false],
  ["check suffix is optional", START, "Nf3+", true],
  ["annotation marks are ignored", START, "e4!?", true],
  ["garbage", START, "hello", false],
];

describe("SAN legality table", () => {
  it.each(SAN_ROWS)("%s", (_name, fen, san, ok) => {
    expect(parseSan(mustParse(fen), san).ok).toBe(ok);
  });
});

describe("rules total", () => {
  it("has at least 60 table cases", () => {
    expect(MOVES.length + SAN_ROWS.length).toBeGreaterThanOrEqual(60);
  });
});

describe("castling rights over time", () => {
  const play = (moves: string[]) => {
    const game = createGame(CASTLE);
    for (const san of moves) expect(game.play(san).ok).toBe(true);
    return game;
  };
  const kingTargets = (fen: string, from: string) => destinations(mustParse(fen), from);

  it("is lost after the king moves and returns", () => {
    const game = play(["Ke2", "Ke7", "Ke1", "Ke8"]);
    expect(game.fen().split(" ")[2]).toBe("-");
    expect(kingTargets(game.fen(), "e1")).toEqual(["d1", "d2", "e2", "f1", "f2"]);
  });

  it("is lost on one side after that rook moves and returns", () => {
    const game = play(["Rg1", "Rg8", "Rh1", "Rh8"]);
    expect(game.fen().split(" ")[2]).toBe("Qq");
    expect(kingTargets(game.fen(), "e1")).toContain("c1");
    expect(kingTargets(game.fen(), "e1")).not.toContain("g1");
  });

  it("is lost after the rook is captured", () => {
    const position = mustParse("r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1");
    const capture = legalMoves(position).find(
      (move) => squareName(move.from) === "h8" && squareName(move.to) === "h1",
    );
    expect(capture).toBeDefined();
    if (capture) makeMove(position, capture);
    expect(toFen(position).split(" ")[2]).toBe("Qq");
  });

  it("moves the rook with the king when castling", () => {
    const game = play(["O-O", "O-O-O"]);
    expect(game.fen().split(" ")[0]).toBe("2kr3r/8/8/8/8/8/8/R4RK1");
  });

  it("flags castling moves", () => {
    const castles = legalMoves(mustParse(CASTLE)).filter((move) => move.flags & MoveFlag.Castle);
    expect(castles.map((move) => squareName(move.to)).sort()).toEqual(["c1", "g1"]);
  });
});

describe("en passant over time", () => {
  it("is available for exactly one move", () => {
    const game = createGame("k7/3p4/8/4P3/8/8/8/K7 b - - 0 1");
    expect(game.play("d5").ok).toBe(true);
    expect(game.legalMoves().some((move) => move.flags & MoveFlag.EnPassant)).toBe(true);
    expect(game.play("Kb1").ok).toBe(true);
    expect(game.play("Kb8").ok).toBe(true);
    expect(parseSan(game.position(), "exd6").ok).toBe(false);
  });

  it("removes the captured pawn", () => {
    const game = createGame("k7/8/8/3pP3/8/8/8/7K w - d6 0 1");
    expect(game.play("exd6").ok).toBe(true);
    expect(game.fen().split(" ")[0]).toBe("k7/8/3P4/8/8/8/8/7K");
  });
});
