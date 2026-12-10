import { describe, expect, it } from "vitest";
import {
  emptyGameStats,
  emptyPuzzleResult,
  type FinishedGameInfo,
  fullMoves,
  gamesTotal,
  gamesVsAi,
  outcomeFor,
  PERSONA_IDS,
  playerMoves,
  recordCount,
  recordGame,
  recordPuzzle,
} from "../src/progress/stats";
import { mulberry32, nextInt } from "../src/rng";
import { BLACK, WHITE } from "../src/types";

const game = (over: Partial<FinishedGameInfo> = {}): FinishedGameInfo => ({
  opponent: "odette",
  playerColor: WHITE,
  result: "1-0",
  plies: 41,
  ...over,
});

describe("outcomeFor", () => {
  it("maps results to the player's view", () => {
    expect(outcomeFor("1-0", WHITE)).toBe("win");
    expect(outcomeFor("1-0", BLACK)).toBe("loss");
    expect(outcomeFor("0-1", WHITE)).toBe("loss");
    expect(outcomeFor("0-1", BLACK)).toBe("win");
    expect(outcomeFor("1/2-1/2", WHITE)).toBe("draw");
    expect(outcomeFor("*", WHITE)).toBeNull();
  });
});

describe("move counting", () => {
  it("counts full moves and the player's own moves", () => {
    expect(fullMoves(41)).toBe(21);
    expect(fullMoves(40)).toBe(20);
    expect(playerMoves(41, WHITE)).toBe(21);
    expect(playerMoves(41, BLACK)).toBe(20);
    expect(playerMoves(40, BLACK)).toBe(20);
  });
});

describe("recordGame", () => {
  it("counts wins, draws and losses per difficulty", () => {
    let stats = emptyGameStats();
    stats = recordGame(stats, game());
    stats = recordGame(stats, game({ result: "1/2-1/2" }));
    stats = recordGame(stats, game({ result: "0-1" }));
    stats = recordGame(stats, game({ opponent: "pip", result: "0-1", playerColor: BLACK }));
    expect(stats.byOpponent.odette).toEqual({ wins: 1, draws: 1, losses: 1 });
    expect(stats.byOpponent.pip).toEqual({ wins: 1, draws: 0, losses: 0 });
    expect(stats.byOpponent.cordelia).toEqual({ wins: 0, draws: 0, losses: 0 });
    expect(gamesVsAi(stats)).toBe(4);
  });

  it("tracks the longest game and the fastest win", () => {
    let stats = emptyGameStats();
    stats = recordGame(stats, game({ plies: 61 }));
    stats = recordGame(stats, game({ plies: 25 }));
    stats = recordGame(stats, game({ plies: 90, result: "0-1" }));
    expect(stats.longestGame).toBe(45);
    expect(stats.fastestWin).toBe(13);
    stats = recordGame(stats, game({ plies: 24, playerColor: BLACK, result: "0-1" }));
    expect(stats.fastestWin).toBe(12);
  });

  it("keeps the fastest win null while there is no win", () => {
    const stats = recordGame(emptyGameStats(), game({ result: "0-1" }));
    expect(stats.fastestWin).toBeNull();
  });

  it("counts pass-and-play games apart from the AI records", () => {
    const stats = recordGame(emptyGameStats(), game({ opponent: null, plies: 50 }));
    expect(stats.passGames).toBe(1);
    expect(gamesVsAi(stats)).toBe(0);
    expect(gamesTotal(stats)).toBe(1);
    expect(stats.longestGame).toBe(25);
    expect(stats.fastestWin).toBeNull();
  });

  it("ignores unfinished games and never mutates its input", () => {
    const start = emptyGameStats();
    const frozen = JSON.stringify(start);
    expect(recordGame(start, game({ result: "*" }))).toBe(start);
    recordGame(start, game());
    expect(JSON.stringify(start)).toBe(frozen);
  });

  it("keeps totals consistent over 200 random game results", () => {
    const rng = mulberry32(2026);
    const results = ["1-0", "0-1", "1/2-1/2", "*"] as const;
    let stats = emptyGameStats();
    let finished = 0;
    let pass = 0;
    for (let i = 0; i < 200; i++) {
      const opponent = nextInt(rng, 6) === 5 ? null : (PERSONA_IDS[nextInt(rng, 5)] ?? null);
      const result = results[nextInt(rng, 4)] ?? "*";
      stats = recordGame(stats, {
        opponent,
        playerColor: nextInt(rng, 2) === 0 ? WHITE : BLACK,
        result,
        plies: nextInt(rng, 160),
      });
      if (result !== "*") {
        finished++;
        if (opponent === null) pass++;
      }
      for (const id of PERSONA_IDS) {
        const record = stats.byOpponent[id];
        expect(Math.min(record.wins, record.draws, record.losses)).toBeGreaterThanOrEqual(0);
        expect(recordCount(record)).toBe(record.wins + record.draws + record.losses);
      }
      expect(stats.longestGame).toBeGreaterThanOrEqual(0);
      if (stats.fastestWin !== null) expect(stats.fastestWin).toBeGreaterThan(0);
    }
    expect(gamesTotal(stats)).toBe(finished);
    expect(stats.passGames).toBe(pass);
  });
});

describe("recordPuzzle", () => {
  const solve = (hints: number, seconds: number, over = {}) => ({
    solved: true,
    hints,
    shownSolution: false,
    seconds,
    wrongMoves: 0,
    ...over,
  });

  it("counts attempts, stars and the best time", () => {
    let results = recordPuzzle({}, "c1-01", { ...solve(0, 0), solved: false, wrongMoves: 2 });
    expect(results["c1-01"]).toEqual({ stars: 0, bestSeconds: null, attempts: 1, wrongMoves: 2 });
    results = recordPuzzle(results, "c1-01", solve(1, 40, { wrongMoves: 1 }));
    expect(results["c1-01"]).toEqual({ stars: 2, bestSeconds: 40, attempts: 2, wrongMoves: 3 });
    results = recordPuzzle(results, "c1-01", solve(0, 55));
    expect(results["c1-01"]).toMatchObject({ stars: 3, bestSeconds: 40, attempts: 3 });
    results = recordPuzzle(results, "c1-01", solve(0, 12));
    expect(results["c1-01"]?.bestSeconds).toBe(12);
  });

  it("does not record a time for a shown solution and keeps earlier stars", () => {
    let results = recordPuzzle({}, "c2-03", solve(0, 30));
    results = recordPuzzle(results, "c2-03", solve(0, 3, { shownSolution: true }));
    expect(results["c2-03"]).toMatchObject({ stars: 3, bestSeconds: 30, attempts: 2 });
    const shown = recordPuzzle({}, "c2-04", solve(0, 3, { shownSolution: true }));
    expect(shown["c2-04"]).toMatchObject({ stars: 1, bestSeconds: null });
  });

  it("ignores impossible seconds and negative wrong moves", () => {
    const results = recordPuzzle({}, "c1-02", solve(0, Number.NaN, { wrongMoves: -4 }));
    expect(results["c1-02"]).toEqual({ stars: 3, bestSeconds: null, attempts: 1, wrongMoves: 0 });
    expect(emptyPuzzleResult().stars).toBe(0);
  });
});
