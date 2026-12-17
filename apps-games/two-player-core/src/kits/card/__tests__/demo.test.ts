import { describe, expect, it } from "vitest";
import type { Bot } from "../../../bot/types";
import { type MatchRules, playBotMatch, tallyBotMatches } from "../../../harness";
import { createMatchRunner } from "../../../match/runner";
import type { Seat } from "../../../match/seats";
import { hasRolled } from "../dice";
import { isComplete } from "../scoresheet";
import {
  dashCore as core,
  DASH_ROWS,
  type DashAction,
  type DashState,
  dashActions,
  dashScore,
  dashTotal,
} from "../toy";

const { createRng } = await import("@web-games/kit");

const context = (seed: number) => ({
  seed,
  options: {},
  rng: createRng(seed),
  firstSeat: "p1" as const,
  mode: "friend" as const,
  level: null,
});

const rules = (rngSeed: number): MatchRules<DashState, DashAction> => {
  const rng = createRng(rngSeed);
  return {
    initial: (seed) => core.init({ ...context(seed), rng }),
    actor: (state) => state.turn,
    isLegal: (state, action) => core.isLegal(state, state.turn, action),
    apply: (state, action) => core.apply(state, state.turn, action, { rng }),
    outcome: (state) => core.outcome(state)?.winner ?? null,
  };
};

const botFor = (seat: Seat): Bot<DashState, DashAction> => ({
  pick: (state, rng, level) => {
    const action = core.bot?.pick(core.view(state, seat), rng, level);
    if (!action) throw new Error("no action");
    return action;
  },
});

describe("card and dice kit demo: Dice Dash through the kit", () => {
  it("scores each row from the dice", () => {
    expect(dashScore("pair", [2, 2, 5, 5, 1])).toBe(10);
    expect(dashScore("pair", [1, 2, 3, 4, 6])).toBe(0);
    expect(dashScore("triple", [4, 4, 4, 1, 2])).toBe(12);
    expect(dashScore("triple", [4, 4, 1, 1, 2])).toBe(0);
    expect(dashScore("run", [2, 3, 4, 5, 5])).toBe(20);
    expect(dashScore("run", [1, 2, 3, 5, 6])).toBe(0);
    expect(dashScore("sum", [1, 2, 3, 4, 5])).toBe(15);
    expect(dashScore("sixes", [6, 6, 1, 2, 6])).toBe(18);
  });

  it("starts with a fresh sheet and hides the deck", () => {
    const state = core.init(context(1));
    expect(core.actor(state)).toBe("p1");
    expect(core.legalActions?.(state, "p1")).toEqual([{ type: "roll" }]);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
    const view = core.view(state, "p2");
    expect(view).not.toHaveProperty("deck");
    expect(JSON.stringify(view)).not.toContain("wave");
    expect(view.cardsLeft).toBe(12);
    expect(view.you).toBe("p2");
  });

  it("walks one turn: roll, hold, reroll, score, draw", () => {
    const rng = createRng(3);
    let state = core.init(context(3));
    expect(core.isLegal(state, "p1", { type: "hold", index: 0 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "score", row: "sum" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "roll" })).toBe(false);
    state = core.apply(state, "p1", { type: "roll" }, { rng });
    expect(state.hand.rollsLeft).toBe(2);
    expect(dashActions(state)).toHaveLength(1 + 5 + 5);
    state = core.apply(state, "p1", { type: "hold", index: 0 }, { rng });
    expect(state.hand.held[0]).toBe(true);
    const kept = state.hand.values[0];
    state = core.apply(state, "p1", { type: "roll" }, { rng });
    expect(state.hand.values[0]).toBe(kept);
    const total = dashScore("sum", state.hand.values);
    state = core.apply(state, "p1", { type: "score", row: "sum" }, { rng });
    expect(state.turn).toBe("p2");
    expect(state.sheets.p1.entries.sum).toBe(total);
    expect(state.bonus.p1).toBeGreaterThanOrEqual(1);
    expect(state.hand.rollsLeft).toBe(3);
    expect(core.isLegal(state, "p1", { type: "roll" })).toBe(false);
    expect(core.score?.(state)).toEqual({ p1: dashTotal(state, "p1"), p2: 0 });
  });

  it("is deterministic for a seed", () => {
    const run = (): string => {
      const result = playBotMatch(
        rules(5),
        { p1: botFor("p1"), p2: botFor("p2") },
        { seed: 5, rng: createRng(5), levels: { p1: 2, p2: 2 } },
      );
      return JSON.stringify(result.state);
    };
    expect(run()).toBe(run());
  });

  it("plays bot against bot to the end, every sheet filled", () => {
    const result = playBotMatch(
      rules(21),
      { p1: botFor("p1"), p2: botFor("p2") },
      { seed: 21, rng: createRng(21), levels: { p1: 3, p2: 3 } },
    );
    expect(result.winner).not.toBe("unfinished");
    expect(isComplete(result.state.sheets.p1) && isComplete(result.state.sheets.p2)).toBe(true);
    expect(DASH_ROWS).toHaveLength(5);
    expect(core.actor(result.state)).toBeNull();
    expect(core.legalActions?.(result.state, "p1")).toEqual([]);
  });

  it("lets the hard bot beat the easy bot more often", () => {
    const tally = tallyBotMatches(
      rules(1),
      { p1: botFor("p1"), p2: botFor("p2") },
      { seed: 40, rng: createRng(40), levels: { p1: 3, p2: 1 }, matches: 40 },
    );
    expect(tally.unfinished).toBe(0);
    expect(tally.wins.p1).toBeGreaterThan(tally.wins.p2);
  });

  it("plays a whole match through the runner against the bot, player acting by submit", () => {
    const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng: createRng });
    runner.begin();
    const mine = core.bot;
    if (!mine) throw new Error("no bot");
    const rng = createRng(99);
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 50_000) {
      guard += 1;
      runner.tick();
      const { game, match } = runner.state();
      if (match.phase === "playing" && game && core.actor(game) === "p1") {
        const view = runner.view("p1");
        if (!view) throw new Error("no view");
        // Scoring before the first roll is refused by the rules, whoever asks.
        if (!hasRolled(game.hand)) {
          expect(runner.submit("p1", { type: "score", row: "sum" })).toBe(false);
        }
        // Player 1 reuses the heuristic as its "hands"; the runner still checks every action.
        expect(runner.submit("p1", mine.pick(view, rng, 3) as DashAction)).toBe(true);
      }
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.log().some((e) => e.bot)).toBe(true);
    expect(runner.log().some((e) => !e.bot)).toBe(true);
  });
});
