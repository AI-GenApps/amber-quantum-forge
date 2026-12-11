import { describe, expect, it } from "vitest";
import { parseFen, START_FEN } from "../src/fen";
import { createGame } from "../src/game";
import { computeHash } from "../src/zobrist";
import { playScript, randomGame } from "./helpers/positions";

const CASTLE_FEN = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";

describe("game history", () => {
  it("starts from the standard position", () => {
    const game = createGame();
    expect(game.initialFen).toBe(START_FEN);
    expect(game.history()).toEqual([]);
    expect(game.canUndo()).toBe(false);
    expect(game.canRedo()).toBe(false);
    expect(game.result()).toBe("*");
  });

  it("records SAN, FEN and hash for each move", () => {
    const game = playScript(undefined, ["e4", "e5"]);
    const history = game.history();
    expect(history.map((entry) => entry.san)).toEqual(["e4", "e5"]);
    expect(history[0]?.fen).toBe("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1");
    expect(game.hashes()).toHaveLength(3);
    expect(history[1]?.hash).toBe(game.position().hash);
  });

  it("rejects illegal moves and keeps the position", () => {
    const game = createGame();
    const result = game.play("e5");
    expect(result.ok).toBe(false);
    expect(game.fen()).toBe(START_FEN);
    const byMove = game.play({ from: 12, to: 28, promotion: 0, flags: 0 });
    expect(byMove.ok).toBe(true);
    expect(game.play({ from: 12, to: 28, promotion: 0, flags: 0 }).ok).toBe(false);
  });

  it("throws on an invalid start FEN", () => {
    expect(() => createGame("nonsense")).toThrow(RangeError);
  });
});

describe("undo and redo", () => {
  it("undoes and redoes in order", () => {
    const game = playScript(undefined, ["e4", "e5", "Nf3"]);
    expect(game.undo()).toBe(true);
    expect(game.undo()).toBe(true);
    expect(game.history().map((entry) => entry.san)).toEqual(["e4"]);
    expect(game.canRedo()).toBe(true);
    expect(game.redo()).toBe(true);
    expect(game.history().map((entry) => entry.san)).toEqual(["e4", "e5"]);
    expect(game.redo()).toBe(true);
    expect(game.redo()).toBe(false);
    expect(game.fen()).toBe(playScript(undefined, ["e4", "e5", "Nf3"]).fen());
  });

  it("clears redo after a new move", () => {
    const game = playScript(undefined, ["e4", "e5"]);
    game.undo();
    game.play("c5");
    expect(game.canRedo()).toBe(false);
    expect(game.history().map((entry) => entry.san)).toEqual(["e4", "c5"]);
  });

  it("returns false when there is nothing to undo", () => {
    expect(createGame().undo()).toBe(false);
  });

  const restores: readonly (readonly [string, string, readonly string[]])[] = [
    ["castling", CASTLE_FEN, ["O-O"]],
    ["queen-side castling", CASTLE_FEN, ["O-O-O", "O-O"]],
    ["en passant", "k7/8/8/3pP3/8/8/8/7K w - d6 0 1", ["exd6"]],
    ["promotion", "k7/4P3/8/8/8/8/8/7K w - - 0 1", ["e8=Q+"]],
    ["promotion with capture", "k2r4/4P3/8/8/8/8/8/7K w - - 0 1", ["exd8=N"]],
    ["double push", START_FEN, ["e4", "c5", "Nf3"]],
  ];

  it.each(restores)("restores the exact FEN and hash through %s", (_name, fen, moves) => {
    const game = createGame(fen);
    const before = game.fen();
    const hash = game.position().hash;
    for (const san of moves) expect(game.play(san).ok).toBe(true);
    const parsed = parseFen(game.fen());
    expect(parsed.ok && parsed.position.hash).toBe(game.position().hash);
    while (game.undo()) {
      expect(computeHash(game.position())).toBe(game.position().hash);
    }
    expect(game.fen()).toBe(before);
    expect(game.position().hash).toBe(hash);
    expect(game.history()).toHaveLength(0);
  });

  it("keeps hashes consistent over a random game with undo and redo", () => {
    const game = randomGame(55, 150);
    const length = game.history().length;
    const fens = game.history().map((entry) => entry.fen);
    for (let i = 0; i < length; i++) {
      expect(computeHash(game.position())).toBe(game.position().hash);
      game.undo();
    }
    expect(game.fen()).toBe(game.initialFen);
    for (let i = 0; i < length; i++) game.redo();
    expect(game.history().map((entry) => entry.fen)).toEqual(fens);
  });
});

describe("repetition across undo", () => {
  it("lowers the count when a move is undone", () => {
    const game = playScript(undefined, ["Nf3", "Nf6", "Ng1", "Ng8"]);
    expect(game.repetitionCount()).toBe(2);
    game.undo();
    expect(game.repetitionCount()).toBe(1);
    game.redo();
    expect(game.repetitionCount()).toBe(2);
  });

  it("lets play continue after undoing a threefold draw", () => {
    const game = playScript(undefined, ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"]);
    expect(game.status().kind).toBe("draw");
    expect(game.play("e4").ok).toBe(false);
    game.undo();
    expect(game.status().kind).toBe("playing");
    expect(game.play("e5").ok).toBe(true);
  });
});

describe("results for every end condition", () => {
  it("checkmate by white and black", () => {
    expect(playScript(undefined, ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"]).result()).toBe(
      "1-0",
    );
    expect(playScript(undefined, ["f3", "e5", "g4", "Qh4#"]).result()).toBe("0-1");
  });

  it("stalemate", () => {
    const game = createGame("7k/8/5K2/8/8/8/8/6Q1 w - - 0 1");
    game.play("Qg6");
    expect(game.status()).toEqual({ kind: "stalemate" });
    expect(game.result()).toBe("1/2-1/2");
  });

  it("insufficient material", () => {
    const game = createGame("7k/8/8/8/8/8/8/KB6 b - - 0 1");
    expect(game.status()).toEqual({ kind: "draw", reason: "insufficient-material" });
  });

  it("fifty-move rule", () => {
    const game = createGame("k7/8/8/8/8/8/8/K6R w - - 99 80");
    game.play("Rh2");
    expect(game.status()).toEqual({ kind: "draw", reason: "fifty-move" });
  });

  it("threefold repetition", () => {
    const moves = ["Nf3", "Nf6", "Ng1", "Ng8"];
    const game = playScript(undefined, [...moves, ...moves]);
    expect(game.status()).toEqual({ kind: "draw", reason: "threefold" });
    expect(game.result()).toBe("1/2-1/2");
  });

  it("an unfinished game has no result", () => {
    expect(playScript(undefined, ["e4"]).result()).toBe("*");
  });
});
