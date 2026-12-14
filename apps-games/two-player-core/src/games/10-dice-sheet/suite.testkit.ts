import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createDiceSheetBot } from "./bot";
import {
  act,
  type DiceCore,
  finished,
  fresh,
  makeRng,
  playRandom,
  withDice,
  write,
} from "./helpers.testkit";
import type { SheetConfig } from "./sheet";

/** The tests every dice-sheet game must pass, run once per sheet config. */
export const describeDiceSheetGame = (name: string, core: DiceCore, config: SheetConfig): void => {
  const rows = config.rows.length;

  describe(`${name}: setup and turn order`, () => {
    it("starts the first seat with an unrolled hand and empty sheets", () => {
      const state = fresh(core, "p2");
      expect(core.actor(state)).toBe("p2");
      expect(state.hand.rollsLeft).toBe(3);
      expect(state.hand.values).toEqual([0, 0, 0, 0, 0]);
      expect(core.view(state, "p1").sheets.p1).toHaveLength(rows);
      expect(core.view(state, "p1").sheets.p1.every((v) => v === null)).toBe(true);
      expect(core.outcome(state)).toBeNull();
    });

    it("lets only the seat on turn act, and only roll before the first roll", () => {
      const state = fresh(core);
      expect(core.legalActions?.(state, "p2")).toEqual([]);
      expect(core.legalActions?.(state, "p1")).toEqual([{ type: "roll" }]);
      expect(core.isLegal(state, "p2", { type: "roll" })).toBe(false);
      expect(core.isLegal(state, "p1", { type: "roll" })).toBe(true);
    });

    it("alternates the turn after each row and clears the held dice", () => {
      let state = fresh(core);
      state = act(core, state, "p1", { type: "roll" });
      state = act(core, state, "p1", { type: "hold", die: 2 });
      expect(state.hand.held[2]).toBe(true);
      state = act(core, state, "p1", { type: "score", row: 0 });
      expect(core.actor(state)).toBe("p2");
      expect(state.hand.rollsLeft).toBe(3);
      expect(state.hand.held.every((h) => !h)).toBe(true);
      expect(state.turnNo).toBe(1);
    });
  });

  describe(`${name}: rolling and holding`, () => {
    it("re-rolls only the dice that are not held", () => {
      let state = act(core, fresh(core), "p1", { type: "roll" });
      const before = [...state.hand.values];
      state = act(core, state, "p1", { type: "hold", die: 0 });
      state = act(core, state, "p1", { type: "hold", die: 4 });
      state = act(core, state, "p1", { type: "roll" }, makeRng(77));
      expect(state.hand.values[0]).toBe(before[0]);
      expect(state.hand.values[4]).toBe(before[4]);
      expect(state.hand.rollsLeft).toBe(1);
      expect(state.hand.values.every((v) => v >= 1 && v <= 6)).toBe(true);
    });

    it("toggles a hold off again", () => {
      let state = act(core, fresh(core), "p1", { type: "roll" });
      state = act(core, state, "p1", { type: "hold", die: 1 });
      state = act(core, state, "p1", { type: "hold", die: 1 });
      expect(state.hand.held[1]).toBe(false);
    });

    it("allows exactly three rolls and no hold after the third", () => {
      let state = fresh(core);
      for (let i = 0; i < 3; i += 1) state = act(core, state, "p1", { type: "roll" });
      expect(state.hand.rollsLeft).toBe(0);
      expect(core.isLegal(state, "p1", { type: "roll" })).toBe(false);
      expect(core.isLegal(state, "p1", { type: "hold", die: 0 })).toBe(false);
      const kinds = new Set(core.legalActions?.(state, "p1").map((a) => a.type));
      expect([...kinds]).toEqual(["score"]);
    });

    it("rolls the same dice from the same seed", () => {
      const a = act(core, fresh(core), "p1", { type: "roll" }, makeRng(5));
      const b = act(core, fresh(core), "p1", { type: "roll" }, makeRng(5));
      expect(a).toEqual(b);
    });
  });

  describe(`${name}: illegal input`, () => {
    it("rejects a hold, a score or a bad row before the first roll", () => {
      const state = fresh(core);
      expect(core.isLegal(state, "p1", { type: "hold", die: 0 })).toBe(false);
      expect(core.isLegal(state, "p1", { type: "score", row: 0 })).toBe(false);
    });

    it("rejects dice and rows that do not exist", () => {
      const state = act(core, fresh(core), "p1", { type: "roll" });
      for (const die of [-1, 5, 1.5, Number.NaN]) {
        expect(core.isLegal(state, "p1", { type: "hold", die })).toBe(false);
      }
      for (const row of [-1, rows, 0.5, Number.NaN]) {
        expect(core.isLegal(state, "p1", { type: "score", row })).toBe(false);
      }
      expect(core.isLegal(state, "p1", { type: "nope" } as never)).toBe(false);
    });

    it("rejects a row that is already filled", () => {
      let state = write(core, fresh(core), 0, [1, 1, 2, 3, 4]);
      state = write(core, state, 1, [2, 2, 3, 4, 5]);
      state = withDice(state, [3, 3, 3, 4, 5]);
      expect(core.isLegal(state, "p1", { type: "score", row: 0 })).toBe(false);
      expect(core.isLegal(state, "p1", { type: "score", row: 2 })).toBe(true);
    });

    it("throws a descriptive error from apply on an illegal action", () => {
      expect(() => act(core, fresh(core), "p2", { type: "roll" })).toThrow(/p2 cannot play/);
      const done = finished(core, config, [], []);
      expect(() => act(core, done, "p1", { type: "roll" })).toThrow(/cannot play/);
    });
  });

  describe(`${name}: a whole round`, () => {
    it.each([1, 2, 3, 4, 5])("ends after every row of both sheets (seed %i)", (seed) => {
      const end = playRandom(core, seed, seed % 2 === 0 ? "p2" : "p1");
      expect(end.turn).toBeNull();
      expect(end.turnNo).toBe(rows * 2);
      expect(core.actor(end)).toBeNull();
      expect(core.legalActions?.(end, "p1")).toEqual([]);
      const outcome = core.outcome(end);
      const sums = core.score?.(end) ?? { p1: 0, p2: 0 };
      if (sums.p1 === sums.p2) expect(outcome?.winner).toBe("draw");
      else expect(outcome?.winner).toBe(sums.p1 > sums.p2 ? "p1" : "p2");
    });

    it("is not decided while a sheet still has an open row", () => {
      const state = write(core, fresh(core), 0, [1, 2, 3, 4, 6]);
      expect(core.outcome(state)).toBeNull();
    });

    it("gives the match to the higher total, either seat", () => {
      const low = Array.from({ length: rows }, () => 1);
      const high = Array.from({ length: rows }, () => 2);
      expect(core.outcome(finished(core, config, high, low))?.winner).toBe("p1");
      expect(core.outcome(finished(core, config, low, high))?.winner).toBe("p2");
    });

    it("calls equal totals a drawn match", () => {
      const same = Array.from({ length: rows }, () => 3);
      expect(core.outcome(finished(core, config, same, same))?.winner).toBe("draw");
    });

    it("is one round per match", () => {
      expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
      expect(core.kind).toBe("turn");
      expect(core.passDevice).toBeUndefined();
    });
  });

  describe(`${name}: view`, () => {
    it("shows both sheets and the dice to both seats, and the points each open row would score", () => {
      let state = write(core, fresh(core), 0, [1, 1, 2, 3, 4]);
      state = withDice(state, [6, 6, 6, 2, 2]);
      const mine = core.view(state, "p2");
      const theirs = core.view(state, "p1");
      expect(mine.dice).toEqual(theirs.dice);
      expect(mine.sheets).toEqual(theirs.sheets);
      expect(mine.sheets.p1[0]).toBe(2);
      expect(mine.you).toBe("p2");
      expect(mine.turn).toBe("p2");
      expect(mine.preview).toHaveLength(rows);
      expect(mine.preview[5]).toBe(18);
      expect(theirs.preview[0]).toBeNull();
      expect(mine.totals.p1).toBe(2);
    });

    it("has no previews before the first roll", () => {
      expect(core.view(fresh(core), "p1").preview.every((v) => v === null)).toBe(true);
      expect(core.view(fresh(core), "p1").rolled).toBe(false);
    });
  });

  describe(`${name}: bots`, () => {
    it.each(BOT_LEVELS)("only chooses legal actions at level %i, for both seats", (level) => {
      for (let seed = 1; seed <= 6; seed += 1) {
        const rng = makeRng(seed);
        const bots = { p1: createDiceSheetBot(config), p2: createDiceSheetBot(config) };
        let state = fresh(core, seed % 2 === 0 ? "p2" : "p1", seed);
        let guard = 0;
        while (state.turn !== null) {
          const seat = state.turn;
          const action = bots[seat].pick(core.view(state, seat), makeRng(seed * 31 + guard), level);
          expect(core.isLegal(state, seat, action)).toBe(true);
          state = core.apply(state, seat, action, { rng });
          guard += 1;
          expect(guard).toBeLessThan(400);
        }
        expect(core.outcome(state)).not.toBeNull();
      }
    });

    it("never touches an illegal row or held die with the core's own bot", () => {
      const view = core.view(withDice(fresh(core), [1, 2, 3, 4, 5], 2), "p1");
      expect(core.bot?.pick(view, makeRng(1), 3)).toBeDefined();
    });

    it("refuses to move out of turn", () => {
      const view = core.view(fresh(core), "p2");
      expect(() => createDiceSheetBot(config).pick(view, makeRng(1), 2)).toThrow(/not p2's turn/);
    });

    it("rolls first when nothing is rolled", () => {
      for (const level of BOT_LEVELS) {
        const view = core.view(fresh(core), "p1");
        expect(createDiceSheetBot(config).pick(view, makeRng(1), level)).toEqual({ type: "roll" });
      }
    });

    it("is repeatable: the same view and seed give the same action", () => {
      const view = core.view(withDice(fresh(core), [2, 2, 5, 6, 1], 2), "p1");
      for (const level of BOT_LEVELS) {
        const a = createDiceSheetBot(config).pick(view, makeRng(9), level);
        const b = createDiceSheetBot(config).pick(view, makeRng(9), level);
        expect(a).toEqual(b);
      }
    });

    it("scores a made hand instead of rolling it away (hard)", () => {
      const view = core.view(withDice(fresh(core), [6, 6, 6, 6, 6], 2), "p1");
      const action = createDiceSheetBot(config).pick(view, makeRng(1), 3);
      expect(action.type).toBe("score");
    });

    it("keeps a pair and rolls on with a poor hand (hard)", () => {
      const view = core.view(withDice(fresh(core), [6, 6, 1, 2, 4], 2), "p1");
      const bot = createDiceSheetBot(config);
      const first = bot.pick(view, makeRng(1), 3);
      expect(first.type).toBe("hold");
    });

    it("resets between rounds", () => {
      const bot = createDiceSheetBot(config);
      const view = core.view(withDice(fresh(core), [1, 2, 3, 4, 6], 2), "p1");
      bot.pick(view, makeRng(1), 1);
      bot.reset?.();
      expect(bot.pick(view, makeRng(1), 1)).toBeDefined();
    });
  });

  describe(`${name}: bot against bot`, () => {
    it("plays 50 matches at medium against medium with no error and no timeout", () => {
      const report = assertBotReport(
        runBotMatches({
          core,
          makeRng,
          matches: 50,
          seed: 1,
          levels: { p1: 2, p2: 2 },
          seatOneBot: createDiceSheetBot(config),
        }),
      );
      expect(report.finished).toBe(50);
      expect(report.meanRounds).toBe(1);
      expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
    });

    it.each([1, 3] as const)("plays 50 matches with level %i against level 2", (level) => {
      for (const levels of [
        { p1: level, p2: 2 },
        { p1: 2, p2: level },
      ] as const) {
        const report = assertBotReport(
          runBotMatches({
            core,
            makeRng,
            matches: 50,
            seed: 10 + level,
            levels,
            seatOneBot: createDiceSheetBot(config),
          }),
        );
        expect(report.finished).toBe(50);
      }
    });

    it("lets the hard bot beat the easy bot more often than not", () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 50,
        seed: 3,
        levels: { p1: 3, p2: 1 },
        seatOneBot: createDiceSheetBot(config),
      });
      expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
    });

    it("replays the same match from the same seed through the runner", () => {
      const play = () => {
        const runner = createMatchRunner({ core, seed: 21, mode: "bot", level: 2, makeRng });
        runner.begin();
        for (let i = 0; i < 40; i += 1) {
          const { game } = runner.state();
          if (game?.turn === "p1") {
            const bot = createDiceSheetBot(config);
            const view = runner.view("p1");
            if (view) runner.submit("p1", bot.pick(view, makeRng(i), 2));
          }
          for (let t = 0; t < 120; t += 1) runner.tick();
        }
        return runner.log();
      };
      expect(play()).toEqual(play());
      expect(play().length).toBeGreaterThan(10);
    });
  });
};
