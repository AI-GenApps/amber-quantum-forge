import { describe, expect, it } from "vitest";
import { Board, legalMoves, moveToUci } from "../src/index";
import { parseInfo, startSession } from "./helpers";

describe("stop and search hygiene (in process)", () => {
  it("honours stop within 50 ms during go infinite, repeatedly", async () => {
    const session = startSession();
    session.send("position startpos");
    const latencies: number[] = [];
    for (let round = 0; round < 6; round++) {
      session.lines.length = 0;
      session.send("go infinite");
      await session.waitFor((line) => line.startsWith("info depth 5"));
      await new Promise((resolve) => setTimeout(resolve, 40 + round * 37));
      const sent = performance.now();
      session.send("stop");
      await session.waitFor((line) => line.startsWith("bestmove"));
      latencies.push(performance.now() - sent);
    }
    expect(Math.max(...latencies)).toBeLessThan(50);
  });

  it("stops a deep search in a complicated position quickly too", async () => {
    const session = startSession(32);
    session.send(
      "position fen r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    );
    session.send("go infinite");
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const sent = performance.now();
    session.send("stop");
    await session.waitFor((line) => line.startsWith("bestmove"));
    expect(performance.now() - sent).toBeLessThan(50);
  });

  it("never mixes output: stop, position and go straight after each other", async () => {
    const session = startSession();
    session.send("position startpos");
    session.send("go infinite");
    await session.waitFor((line) => line.startsWith("info depth 4"));
    const second = "4k3/8/8/8/8/8/4PPPP/4K2R w K - 0 1";
    session.send("stop");
    session.send(`position fen ${second}`);
    session.send("go depth 6");
    await session.waitFor(
      (line) =>
        line.startsWith("bestmove") &&
        session.lines.filter((l) => l.startsWith("bestmove")).length === 2,
    );
    const firstEnd = session.lines.findIndex((line) => line.startsWith("bestmove"));
    const secondLines = session.lines.slice(firstEnd + 1);
    const depths = secondLines
      .map((line) => parseInfo(line))
      .filter((info) => info !== null && info.bound === "")
      .map((info) => info?.depth);
    expect(depths).toEqual([1, 2, 3, 4, 5, 6]);
    const board = new Board();
    board.setFen(second);
    const legal = legalMoves(board).map((move) => moveToUci(move, false));
    for (const line of secondLines) {
      const info = parseInfo(line);
      if (info) expect(legal).toContain(info.pv[0]);
    }
    expect(legal).toContain((secondLines.at(-1) ?? "").split(" ")[1]);
    const firstLines = session.lines.slice(0, firstEnd);
    const startBoard = new Board();
    startBoard.setFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    const startMoves = legalMoves(startBoard).map((move) => moveToUci(move, false));
    for (const line of firstLines) {
      const info = parseInfo(line);
      if (info) expect(startMoves).toContain(info.pv[0]);
    }
  });

  it("a second go while one is running first finishes the old search with its own bestmove", async () => {
    const session = startSession();
    session.send("position startpos");
    session.send("go infinite");
    await session.waitFor((line) => line.startsWith("info depth 3"));
    session.send("go depth 3");
    await session.waitCount(2, (line) => line.startsWith("bestmove"));
    const bestmoves = session.lines.filter((line) => line.startsWith("bestmove")).length;
    expect(bestmoves).toBe(2);
  });

  it("quit stops a running search", async () => {
    const session = startSession();
    session.send("position startpos");
    session.send("go infinite");
    await session.waitFor((line) => line.startsWith("info depth 3"));
    session.send("quit");
    await session.engine.whenIdle();
    expect(session.lines.some((line) => line.startsWith("bestmove"))).toBe(true);
  });
});
