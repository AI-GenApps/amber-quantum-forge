import { describe, expect, it } from "vitest";
import { createGame, repetitionKey } from "../src/game";
import { gameStatus, insufficientMaterial, resultToken } from "../src/status";
import { mustParse } from "./helpers/positions";

const playAll = (fen: string | undefined, moves: readonly string[]) => {
  const game = createGame(fen);
  for (const san of moves) {
    const result = game.play(san);
    if (!result.ok) throw new Error(`${san}: ${result.error.message}`);
  }
  return game;
};

describe("checkmate", () => {
  it("fool's mate", () => {
    const game = playAll(undefined, ["f3", "e5", "g4", "Qh4#"]);
    expect(game.status()).toEqual({ kind: "checkmate", winner: 1 });
    expect(game.result()).toBe("0-1");
  });

  it("scholar's mate", () => {
    const game = playAll(undefined, ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"]);
    expect(game.status()).toEqual({ kind: "checkmate", winner: 0 });
    expect(game.result()).toBe("1-0");
  });

  it("back rank mate", () => {
    const game = playAll("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", ["Ra8#"]);
    expect(game.status()).toEqual({ kind: "checkmate", winner: 0 });
  });

  it("refuses moves after the game ends", () => {
    const game = playAll(undefined, ["f3", "e5", "g4", "Qh4#"]);
    const result = game.play("a3");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("game-over");
  });

  it("reports plain check", () => {
    expect(gameStatus(mustParse("4k3/8/8/8/8/8/4r3/4K3 w - - 0 1"))).toEqual({ kind: "check" });
  });
});

const STALEMATES = [
  "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1",
  "k7/P7/K7/8/8/8/8/8 b - - 0 1",
  "k7/2Q5/1K6/8/8/8/8/8 b - - 0 1",
  "5k2/5P2/5K2/8/8/8/8/8 b - - 0 1",
  "8/8/8/8/8/5k2/5p2/5K2 w - - 0 1",
  "k7/2K5/1Q6/8/8/8/8/8 b - - 0 1",
];

describe("stalemate", () => {
  it.each(STALEMATES)("%s", (fen) => {
    expect(gameStatus(mustParse(fen))).toEqual({ kind: "stalemate" });
    expect(resultToken(gameStatus(mustParse(fen)))).toBe("1/2-1/2");
  });
});

describe("insufficient material", () => {
  const draws = [
    "8/8/8/4k3/8/8/8/4K3 w - - 0 1",
    "8/8/8/4k3/8/8/8/3BK3 w - - 0 1",
    "8/8/8/4k3/8/8/8/3NK3 w - - 0 1",
    "5b1k/8/8/8/8/8/8/2B1K3 w - - 0 1",
  ];
  const playable = [
    "k3b3/8/8/8/8/8/8/2B1K3 w - - 0 1",
    "8/8/8/4k3/8/8/8/2NNK3 w - - 0 1",
    "8/8/8/4k3/8/8/3P4/4K3 w - - 0 1",
    "8/8/8/4k3/8/8/8/3RK3 w - - 0 1",
    "8/8/8/4k3/8/8/8/3QK3 w - - 0 1",
    "8/8/8/4k3/8/8/8/2BBK3 w - - 0 1",
  ];

  it.each(draws)("%s is a dead draw", (fen) => {
    const position = mustParse(fen);
    expect(insufficientMaterial(position)).toBe(true);
    expect(gameStatus(position)).toEqual({ kind: "draw", reason: "insufficient-material" });
  });

  it.each(playable)("%s is not an automatic draw", (fen) => {
    expect(insufficientMaterial(mustParse(fen))).toBe(false);
    expect(gameStatus(mustParse(fen)).kind).not.toBe("draw");
  });
});

describe("threefold repetition", () => {
  const shuffle = ["Nf3", "Nf6", "Ng1", "Ng8"];

  it("triggers on the third occurrence only", () => {
    const game = createGame();
    for (const san of shuffle) game.play(san);
    expect(game.repetitionCount()).toBe(2);
    expect(game.status().kind).toBe("playing");
    for (const san of shuffle.slice(0, 3)) game.play(san);
    expect(game.status().kind).toBe("playing");
    game.play("Ng8");
    expect(game.repetitionCount()).toBe(3);
    expect(game.status()).toEqual({ kind: "draw", reason: "threefold" });
    expect(game.result()).toBe("1/2-1/2");
  });

  it("does not count positions with different castling rights", () => {
    const game = createGame("r3k3/8/8/8/8/8/8/R3K3 w Qq - 0 1");
    const cycle = ["Ra2", "Ra7", "Ra1", "Ra8"];
    for (let i = 0; i < 2; i++) for (const san of cycle) game.play(san);
    expect(game.status().kind).toBe("playing");
    for (const san of cycle) game.play(san);
    expect(game.status()).toEqual({ kind: "draw", reason: "threefold" });
  });

  it("counts an en passant file only when the capture is possible", () => {
    const capturable = repetitionKey(mustParse("k7/8/8/3pP3/8/8/8/7K w - d6 0 1"));
    const idle = repetitionKey(mustParse("k7/8/8/3p4/8/8/8/7K w - d6 0 1"));
    expect(capturable.endsWith(" d6")).toBe(true);
    expect(idle.endsWith(" -")).toBe(true);
  });
});

describe("fifty-move rule", () => {
  it("draws at exactly 100 half-moves", () => {
    const game = createGame("k7/8/8/8/8/8/8/K6R w - - 99 80");
    expect(game.status().kind).toBe("playing");
    game.play("Rh2");
    expect(game.fen().split(" ")[4]).toBe("100");
    expect(game.status()).toEqual({ kind: "draw", reason: "fifty-move" });
  });

  it("is not drawn at 98 half-moves", () => {
    expect(gameStatus(mustParse("k7/8/8/8/8/8/8/K6R w - - 98 80")).kind).toBe("playing");
  });

  it("lets a mate on the hundredth half-move win", () => {
    const game = createGame("6k1/5ppp/8/8/8/8/8/R5K1 w - - 99 60");
    game.play("Ra8#");
    expect(game.status()).toEqual({ kind: "checkmate", winner: 0 });
  });

  it("resets on a capture or pawn move", () => {
    const game = createGame("k7/8/8/8/8/8/P7/K6R w - - 80 80");
    game.play("a3");
    expect(game.fen().split(" ")[4]).toBe("0");
  });
});
