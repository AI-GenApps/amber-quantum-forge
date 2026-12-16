import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, runLevelMatrix, summariseReport } from "../../harness";
import type { Seat } from "../../match/seats";
import { core, type TicTacToeAction, type TicTacToeState } from "./index";
import { openTwos } from "./rules";

const { createRng } = await import("@web-games/kit");

const fresh = (firstSeat: Seat): TicTacToeState =>
  core.init({ seed: 1, options: {}, rng: createRng(1), firstSeat, mode: "bot", level: 3 });

const ctx = { rng: createRng(1) };

const move = (state: TicTacToeState, cell: number): TicTacToeState =>
  core.apply(state, state.turn, { cell }, ctx);

const botPick = (state: TicTacToeState, seat: Seat, level: BotLevel, seed = 1): TicTacToeAction => {
  const action = core.bot?.pick(core.view(state, seat), createRng(seed), level);
  if (!action) throw new Error("the bot returned no action");
  return action;
};

describe("33 tic tac toe: bot", () => {
  it("only picks legal actions at every level, on every position of random play", () => {
    for (const level of BOT_LEVELS) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const rng = createRng(seed * 7 + level);
        let state = fresh(seed % 2 === 0 ? "p1" : "p2");
        while (core.outcome(state) === null) {
          const seat = state.turn;
          const action = botPick(
            state,
            seat,
            level,
            seed + state.board.cells.filter(Boolean).length,
          );
          expect(core.isLegal(state, seat, action)).toBe(true);
          // Mix bot moves with random ones so many different positions are covered.
          const legal = core.legalActions?.(state, seat) ?? [];
          state = core.apply(state, seat, rng.chance(0.5) ? action : rng.pick(legal), ctx);
        }
      }
    }
  });

  it("takes an immediate win at every level when it does not blunder", () => {
    // p1 owns 0 and 1, p2 owns 3 and 4; p1 to move: cell 2 wins (cell 5 would win for p2).
    for (const level of BOT_LEVELS) {
      let wins = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        const state = [0, 3, 1, 4].reduce(move, fresh("p1"));
        if (botPick(state, "p1", level, seed).cell === 2) wins += 1;
      }
      // Easy blunders 30% of the time, medium 12%, hard never.
      expect(wins).toBeGreaterThanOrEqual(level === 1 ? 22 : level === 2 ? 30 : 40);
    }
  });

  it("blocks an immediate loss at every level when it does not blunder", () => {
    // p1 owns 0 and 1, p2 owns 4; p2 to move after p1's second mark: cell 2 must be blocked.
    for (const level of BOT_LEVELS) {
      let blocks = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        const state = [0, 4, 1].reduce(move, fresh("p1"));
        const cell = botPick(state, "p2", level, seed).cell;
        if (cell === 2) blocks += 1;
        else expect(openTwos(move(state, cell).board, "p1")).toBeGreaterThanOrEqual(0);
      }
      expect(blocks).toBeGreaterThanOrEqual(level === 1 ? 22 : level === 2 ? 30 : 40);
    }
  });

  it("the hard bot never loses against any opponent line, as either seat", () => {
    const explore = (state: TicTacToeState, hard: Seat): void => {
      const outcome = core.outcome(state);
      if (outcome) {
        expect(outcome.winner).not.toBe(hard === "p1" ? "p2" : "p1");
        return;
      }
      if (state.turn === hard) {
        explore(move(state, botPick(state, hard, 3, 5).cell), hard);
      } else {
        for (const action of core.legalActions?.(state, state.turn) ?? []) {
          explore(move(state, action.cell), hard);
        }
      }
    };
    explore(fresh("p1"), "p1");
    explore(fresh("p2"), "p1");
    explore(fresh("p1"), "p2");
    explore(fresh("p2"), "p2");
  });

  it("the hard bot varies its opening move", () => {
    const openings = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1)
      openings.add(botPick(fresh("p1"), "p1", 3, seed).cell);
    expect(openings.size).toBeGreaterThan(3);
  });

  it("is deterministic for a given seed", () => {
    const state = [4, 0].reduce(move, fresh("p1"));
    for (const level of BOT_LEVELS) {
      expect(botPick(state, "p1", level, 9)).toEqual(botPick(state, "p1", level, 9));
    }
  });

  it("refuses to pick on a finished board", () => {
    const won = [0, 3, 1, 4, 2].reduce(move, fresh("p1"));
    expect(() => botPick(won, "p2", 2)).toThrow(/no legal action/);
  });

  it("waits longer to move at higher levels", () => {
    expect(core.botThinkTicks).toEqual({ 1: 30, 2: 42, 3: 54 });
  });
});

describe("33 tic tac toe: bot vs bot", () => {
  it("50 matches finish with no error at the default levels", () => {
    const report = assertBotReport(
      runBotMatches({ core, makeRng: createRng, matches: 50, seed: 100 }),
    );
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("33-tic-tac-toe");
  });

  it("hard against hard draws every match, so hard never loses", () => {
    const report = assertBotReport(
      runBotMatches({ core, makeRng: createRng, matches: 20, seed: 300, levels: { p1: 3, p2: 3 } }),
    );
    expect(report.finished).toBe(20);
    expect(report.wins).toEqual({ p1: 0, p2: 0 });
    expect(report.draws).toBe(20);
  });

  it("every other level pairing finishes, and hard beats easy", () => {
    const cells = runLevelMatrix({ core, makeRng: createRng, matches: 20, seed: 500 }, [
      [1, 1],
      [2, 2],
      [3, 1],
      [1, 3],
      [2, 3],
    ]);
    for (const cell of cells) {
      assertBotReport(cell.report);
      expect(cell.report.finished).toBe(20);
    }
    const hardFirst = cells.find((c) => c.p1 === 3 && c.p2 === 1);
    expect(hardFirst?.report.wins.p1).toBeGreaterThan(hardFirst?.report.wins.p2 ?? 0);
    const hardSecond = cells.find((c) => c.p1 === 1 && c.p2 === 3);
    expect(hardSecond?.report.wins.p2).toBeGreaterThan(hardSecond?.report.wins.p1 ?? 0);
  });
});
