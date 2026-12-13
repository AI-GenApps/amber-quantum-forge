import { describe, expect, it } from "vitest";
import { parseBestMove, parseInfo } from "../../src/engine/uci";

describe("parseInfo", () => {
  it("reads a full centipawn line", () => {
    const line =
      "info depth 15 seldepth 22 multipv 1 score cp 34 nodes 184562 nps 1231000 time 150 pv e2e4 e7e5 g1f3 b8c6";
    expect(parseInfo(line)).toEqual({
      depth: 15,
      seldepth: 22,
      multipv: 1,
      score: { kind: "cp", value: 34 },
      nodes: 184562,
      nps: 1231000,
      time: 150,
      pv: ["e2e4", "e7e5", "g1f3", "b8c6"],
    });
  });

  it("reads negative centipawns", () => {
    expect(parseInfo("info depth 9 score cp -118 nodes 9000 pv d7d5")?.score).toEqual({
      kind: "cp",
      value: -118,
    });
  });

  it("reads a mate score", () => {
    expect(parseInfo("info depth 12 seldepth 14 score mate 3 nodes 5000 pv h5f7")?.score).toEqual({
      kind: "mate",
      value: 3,
    });
  });

  it("reads a negative mate score", () => {
    expect(parseInfo("info depth 18 score mate -2 nodes 77 pv a1a2")?.score).toEqual({
      kind: "mate",
      value: -2,
    });
  });

  it("flags lowerbound and upperbound", () => {
    expect(parseInfo("info depth 14 score cp 210 lowerbound nodes 1 pv e2e4")?.bound).toBe("lower");
    expect(parseInfo("info depth 14 score cp -40 upperbound nodes 1 pv e2e4")?.bound).toBe("upper");
    expect(parseInfo("info depth 14 score cp 12 nodes 1 pv e2e4")?.bound).toBeUndefined();
  });

  it("reads the bound when it comes before other fields", () => {
    expect(parseInfo("info depth 3 score cp 5 lowerbound")).toEqual({
      depth: 3,
      score: { kind: "cp", value: 5 },
      bound: "lower",
    });
  });

  it("reads multipv lines", () => {
    expect(parseInfo("info depth 15 multipv 2 score cp 12 pv d2d4 d7d5")).toMatchObject({
      multipv: 2,
      score: { kind: "cp", value: 12 },
      pv: ["d2d4", "d7d5"],
    });
  });

  it("does not depend on the field order", () => {
    expect(parseInfo("info score cp 7 depth 4")).toEqual({
      depth: 4,
      score: { kind: "cp", value: 7 },
    });
  });

  it("tolerates surrounding whitespace and a carriage return", () => {
    expect(parseInfo("  info depth 2 score cp 1 pv e2e4\r\n")?.depth).toBe(2);
  });

  it("leaves optional fields off when they are absent", () => {
    const info = parseInfo("info depth 1 score cp 0");
    expect(info).toEqual({ depth: 1, score: { kind: "cp", value: 0 } });
    expect(info).not.toHaveProperty("pv");
    expect(info).not.toHaveProperty("multipv");
  });

  it.each([
    "info string NNUE evaluation using nn-abc.nnue enabled",
    "info string score cp 20 depth 5",
    "info depth 15 currmove e2e4 currmovenumber 1",
    "info depth 15 currmove g1f3 currmovenumber 2",
    "info nodes 1000 nps 500000 hashfull 12 time 2",
    "info depth 8 seldepth 9 nodes 100",
    "bestmove e2e4 ponder e7e5",
    "uciok",
    "readyok",
    "id name Amber",
    "option name Hash type spin default 16 min 1 max 1024",
    "",
    "   ",
    "go depth 15",
    "informal score cp 5 depth 1",
  ])("ignores %j", (line) => {
    expect(parseInfo(line)).toBeNull();
  });

  it("ignores lines with a broken score", () => {
    expect(parseInfo("info depth 5 score cp abc")).toBeNull();
    expect(parseInfo("info depth 5 score")).toBeNull();
    expect(parseInfo("info depth 5 score cp")).toBeNull();
    expect(parseInfo("info depth 5 score wdl 1 2 3")).toBeNull();
    expect(parseInfo("info depth 5 score cp 1.5")).toBeNull();
  });

  it("ignores lines without a depth", () => {
    expect(parseInfo("info score cp 5 nodes 10")).toBeNull();
  });
});

describe("parseBestMove", () => {
  it("reads a move and an optional ponder move", () => {
    expect(parseBestMove("bestmove e2e4")).toEqual({ move: "e2e4" });
    expect(parseBestMove("bestmove e2e4 ponder e7e5")).toEqual({ move: "e2e4", ponder: "e7e5" });
    expect(parseBestMove("bestmove (none)")).toEqual({ move: "(none)" });
  });

  it("ignores everything else", () => {
    expect(parseBestMove("info depth 1 score cp 0")).toBeNull();
    expect(parseBestMove("bestmove")).toBeNull();
    expect(parseBestMove("")).toBeNull();
  });
});
