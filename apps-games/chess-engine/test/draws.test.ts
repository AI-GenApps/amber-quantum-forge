import { describe, expect, it } from "vitest";
import { Board, formatScore, moveToUci, Searcher } from "../src/index";
import { MATE_SUITE } from "./fixtures/mates";
import { startSession } from "./helpers";

const search = (fen: string, depth: number, moves: readonly string[] = []) => {
  const searcher = new Searcher(8);
  expect(searcher.setFen(fen)).toBeNull();
  for (const move of moves) expect(searcher.playUci(move)).toBe(true);
  const result = searcher.searchSync({ depth });
  return { result, move: moveToUci(result.bestMove, false), score: formatScore(result.score) };
};

describe("draw detection", () => {
  it("scores K vs K, K+N vs K, K+B vs K and same-coloured bishops as dead draws", () => {
    for (const fen of [
      "4k3/8/8/8/8/8/8/4K3 w - - 0 1",
      "4k3/8/8/8/8/8/8/3NK3 w - - 0 1",
      "4k3/8/8/8/8/8/8/2B1K3 w - - 0 1",
      "4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1",
    ]) {
      expect(search(fen, 6).score).toBe("cp 0");
    }
  });

  it("does not treat K+R or opposite-coloured bishops as dead", () => {
    const board = new Board();
    board.setFen("4k3/8/8/8/8/8/8/4KR2 w - - 0 1");
    expect(board.insufficientMaterial()).toBe(false);
    board.setFen("4k1b1/8/8/8/8/8/8/2B1K3 w - - 0 1");
    expect(board.insufficientMaterial()).toBe(false);
    board.setFen("4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1");
    expect(board.insufficientMaterial()).toBe(false);
  });

  it("recognises a repetition on the board: positions 4 plies apart", () => {
    const searcher = new Searcher(8);
    for (const move of ["g1f3", "g8f6", "f3g1", "f6g8"]) expect(searcher.playUci(move)).toBe(true);
    expect(searcher.board.isRepetition(0)).toBe(true);
    expect(searcher.board.isRepetition(searcher.board.hply)).toBe(false);
    const fresh = new Searcher(8);
    for (const move of ["g1f3", "g8f6", "f3e5"]) expect(fresh.playUci(move)).toBe(true);
    expect(fresh.board.isRepetition(0)).toBe(false);
  });

  it("goes for a draw by threefold repetition when it is a queen down", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1";
    const moves = ["b1c3", "b8c6", "c3b1", "c6b8", "b1c3", "b8c6", "c3b1", "c6b8", "b1c3", "b8c6"];
    const losing = search(fen, 6, moves);
    expect(losing.move).toBe("c3b1");
    expect(losing.score).toBe("cp 0");
    const baseline = search(fen, 6);
    expect(baseline.result.score).toBeLessThan(-500);
  });

  it("avoids repeating a third time when it is a queen up", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR b KQkq - 0 1";
    const moves = ["b8c6", "b1c3", "c6b8", "c3b1", "b8c6", "b1c3", "c6b8", "c3b1", "b8c6", "b1c3"];
    const winning = search(fen, 6, moves);
    expect(winning.move).not.toBe("c6b8");
    expect(winning.result.score).toBeGreaterThan(300);
  });

  it("applies the fifty-move rule but lets checkmate on the hundredth half-move win", () => {
    const mateInOne = search("7k/8/6K1/8/8/8/8/R7 w - - 99 100", 4);
    expect(mateInOne.score).toBe("mate 1");
    expect(mateInOne.move).toBe("a1a8");
    const fresh = MATE_SUITE.find((entry) => entry.name === "two rooks, king hunt");
    expect(fresh).toBeDefined();
    const withClock = (fen: string, clock: number): string => fen.replace(/ 0 1$/, ` ${clock} 90`);
    expect(search(withClock(fresh?.fen ?? "", 0), 12).score).toBe("mate 4");
    const nearLimit = search(withClock(fresh?.fen ?? "", 96), 12).score;
    expect(nearLimit.startsWith("mate")).toBe(false);
  });

  it("handles stalemate: no move when stalemated, and it avoids stalemating when winning", async () => {
    expect(search("k7/2Q5/2K5/8/8/8/8/8 b - - 0 1", 4).result.bestMove).toBe(0);
    const mate = search("k7/8/2K5/8/8/8/8/2Q5 w - - 0 1", 8);
    expect(mate.score.startsWith("mate")).toBe(true);
    const session = startSession();
    session.send("position fen 7k/5K2/8/8/8/8/8/6Q1 w - - 0 1");
    session.send("go depth 8");
    await session.waitFor((line) => line.startsWith("bestmove"));
    const best = (session.lines.at(-1) ?? "").split(" ")[1];
    expect(best).not.toBe("g1g6");
    expect(best).not.toBe("g1f1");
  });
});
