import { describe, expect, it } from "vitest";
import { alphaBeta } from "../../bot/minimax";
import { BOT_LEVELS } from "../../bot/types";
import { wallCandidates } from "./candidates";
import { pickDeepening } from "./deepen";
import {
  cell,
  custom,
  fresh,
  makeRng,
  randomPosition,
  step,
  wall,
  wallList,
} from "./helpers.testkit";
import { core, createWallDashBot, wallDashBot } from "./index";
import { createWallDashModel, evaluate, prunedActions } from "./search";
import type { WallDashAction } from "./types";

const viewFor = (state: ReturnType<typeof fresh>) => core.view(state, state.turn);
const pick = (state: ReturnType<typeof fresh>, level: 1 | 2 | 3, seed: number): WallDashAction =>
  wallDashBot.pick(viewFor(state), makeRng(seed), level);

describe("6 wall dash: bot legality", () => {
  it.each(
    BOT_LEVELS,
  )("level %s only submits legal actions in positions from real play", (level) => {
    const seeds = level === 3 ? 10 : 24;
    for (let seed = 1; seed <= seeds; seed += 1) {
      const state = randomPosition(seed, (seed * 5) % 41);
      if (core.outcome(state) !== null) continue;
      const action = pick(state, level, seed);
      expect(core.isLegal(state, state.turn, action)).toBe(true);
    }
  });

  it("reads only its view: the same view gives the same pick for the same generator", () => {
    const state = randomPosition(9, 14);
    for (const level of BOT_LEVELS) {
      expect(pick(state, level, 4)).toEqual(pick(state, level, 4));
    }
  });

  it("refuses to move out of turn or after the round is over", () => {
    const state = fresh();
    expect(() => wallDashBot.pick(core.view(state, "p2"), makeRng(1), 2)).toThrow(/not its turn/);
    const over = custom({ winner: "p1" });
    expect(() => wallDashBot.pick(core.view(over, "p1"), makeRng(1), 1)).toThrow(/not its turn/);
  });

  it("makes independent bots from the factory", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", createWallDashBot().pick(viewFor(state), makeRng(3), 3))).toBe(
      true,
    );
  });
});

describe("6 wall dash: bot tactics", () => {
  // Seat 1 one step from the top, seat 2 far behind.
  const winning = custom({ pawns: { p1: cell(3, 1), p2: cell(3, 0) } });

  it("hard always takes a win in one move", () => {
    for (let seed = 1; seed <= 8; seed += 1)
      expect(
        core.outcome(core.apply(winning, "p1", pick(winning, 3, seed), { rng: makeRng(1) }))
          ?.winner,
      ).toBe("p1");
  });

  it("medium takes the win almost always (it blunders 8% of the time) and easy more often than not", () => {
    const rate = (level: 1 | 2): number => {
      let wins = 0;
      for (let seed = 1; seed <= 200; seed += 1) {
        const action = pick(winning, level, seed);
        if (core.outcome(core.apply(winning, "p1", action, { rng: makeRng(1) }))) wins += 1;
      }
      return wins / 200;
    };
    expect(rate(2)).toBeGreaterThan(0.85);
    expect(rate(1)).toBeGreaterThan(0.45);
  });

  it("easy steps along its shortest route about two times in three, and walls about one time in three", () => {
    let steps = 0;
    let walls = 0;
    const trials = 400;
    for (let seed = 1; seed <= trials; seed += 1) {
      const action = pick(fresh(), 1, seed);
      if (action.kind === "wall") walls += 1;
      else if (action.to === cell(3, 5)) steps += 1;
    }
    expect(steps / trials).toBeGreaterThan(0.55);
    expect(steps / trials).toBeLessThan(0.85);
    expect(walls / trials).toBeGreaterThan(0.15);
    expect(walls / trials).toBeLessThan(0.5);
  });

  it("easy steps toward the goal even when it must go around a wall", () => {
    const state = custom({ walls: wallList([["flat", 5, 3]]) });
    const stepsTaken = new Set<number>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const action = pick(state, 1, seed);
      if (action.kind === "move") stepsTaken.add(action.to);
    }
    expect(stepsTaken.has(cell(3, 5))).toBe(false);
    expect(stepsTaken.has(cell(2, 6)) || stepsTaken.has(cell(4, 6))).toBe(true);
  });

  it("easy still moves when no wall is worth placing near the rival's route", () => {
    const state = custom({ wallsLeft: { p1: 0, p2: 7 } });
    for (let seed = 1; seed <= 60; seed += 1) {
      const action = pick(state, 1, seed);
      expect(action.kind).toBe("move");
    }
  });

  it("a search level walls off a rival that is one step from winning when that wins the race", () => {
    // Seat 2 stands one step from the bottom row. Only the gaps in columns 0, 3 and 4 are open there.
    // Seat 1 is two steps from the top row, so it loses by stepping but wins after closing columns 3 and 4.
    const state = custom({
      pawns: { p1: cell(5, 2), p2: cell(3, 5) },
      walls: wallList([
        ["flat", 5, 1],
        ["flat", 5, 5],
      ]),
    });
    expect(core.isLegal(state, "p1", wall("flat", 5, 3))).toBe(true);
    for (const level of [2, 3] as const) {
      let walled = 0;
      for (let seed = 1; seed <= 20; seed += 1) {
        if (pick(state, level, seed).kind === "wall") walled += 1;
      }
      expect(walled).toBeGreaterThanOrEqual(level === 3 ? 20 : 17);
    }
    expect(pick(state, 3, 1)).toEqual(wall("flat", 5, 3));
  });

  it("hard does not spend walls for a single step while the rival is far from its goal", () => {
    const state = fresh();
    const model = createWallDashModel({ minGain: 2, maxWalls: 12, wallValue: 0.6, urgentRoute: 3 });
    for (const action of model.actions(viewFor(state))) {
      if (action.kind !== "wall") continue;
      const found = wallCandidates(state, "p1", 0, 99).find(
        (c) =>
          c.action.orient === action.orient &&
          c.action.row === action.row &&
          c.action.col === action.col,
      );
      expect(found?.rivalGain ?? 0).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("6 wall dash: search pieces", () => {
  it("lists wall candidates best first, within the limit, only when walls remain", () => {
    const state = fresh();
    const all = wallCandidates(state, "p1", 1, 99);
    expect(all.length).toBeGreaterThan(3);
    const nets = all.map((c) => c.rivalGain - c.ownLoss);
    expect(nets).toEqual([...nets].sort((a, b) => b - a));
    expect(wallCandidates(state, "p1", 1, 4)).toHaveLength(4);
    expect(wallCandidates(custom({ wallsLeft: { p1: 0, p2: 7 } }), "p1", 0, 99)).toEqual([]);
    for (const c of all) expect(core.isLegal(state, "p1", c.action)).toBe(true);
  });

  it("counts a wall that blocks the bot's own route as a loss", () => {
    const state = fresh();
    const own = wallCandidates(state, "p1", 1, 99).filter((c) => c.ownLoss > 0);
    expect(own.length).toBeGreaterThan(0);
  });

  it("treats a rival near its goal as urgent: one step is enough", () => {
    const state = custom({ pawns: { p1: cell(3, 6), p2: cell(3, 5) } });
    expect(wallCandidates(state, "p1", 2, 99, 0)).toEqual([]);
    expect(wallCandidates(state, "p1", 2, 99, 3).length).toBeGreaterThan(0);
  });

  it("evaluates a shorter route as better and prefers keeping walls", () => {
    const ahead = custom({ pawns: { p1: cell(3, 3), p2: cell(3, 0) } });
    expect(evaluate(ahead, "p1", 0.6)).toBeGreaterThan(0);
    expect(evaluate(ahead, "p2", 0.6)).toBeLessThan(0);
    const spent = custom({ wallsLeft: { p1: 3, p2: 7 } });
    expect(evaluate(fresh(), "p1", 1)).toBeGreaterThan(evaluate(spent, "p1", 1));
  });

  it("orders the pruned list with winning and progressing steps before walls", () => {
    const list = prunedActions(fresh(), {
      minGain: 1,
      maxWalls: 12,
      wallValue: 0.6,
      urgentRoute: 0,
    });
    expect(list[0]).toEqual(step(cell(3, 5)));
    expect(list.filter((a) => a.kind === "wall").length).toBeLessThanOrEqual(12);
    expect(
      prunedActions(custom({ winner: "p1" }), {
        minGain: 1,
        maxWalls: 12,
        wallValue: 0,
        urgentRoute: 0,
      }),
    ).toEqual([]);
  });

  it("the model scores a won position as a win and a drawn one as zero", () => {
    const model = createWallDashModel({ minGain: 1, maxWalls: 12, wallValue: 0.6, urgentRoute: 0 });
    expect(model.terminal(core.view(fresh(), "p1"), "p1")).toBeNull();
    expect(model.terminal(core.view(custom({ winner: "p1" }), "p1"), "p1")).toBeGreaterThan(0);
    expect(model.terminal(core.view(custom({ winner: "p1" }), "p2"), "p2")).toBeLessThan(0);
    expect(model.terminal(core.view(custom({ winner: "draw" }), "p2"), "p2")).toBe(0);
    expect(alphaBeta(model, core.view(custom({ winner: "p1" }), "p1"), 3, "p1")).toBeGreaterThan(0);
  });

  it("deepening falls back to the last finished depth when the node budget runs out", () => {
    const model = createWallDashModel({ minGain: 1, maxWalls: 12, wallValue: 0.6, urgentRoute: 0 });
    const view = viewFor(fresh());
    const legal = new Set(model.actions(view).map((a) => JSON.stringify(a)));
    for (const nodes of [1, 6, 80, 400]) {
      const action = pickDeepening(model, view, makeRng(nodes), 4, nodes);
      expect(legal.has(JSON.stringify(action))).toBe(true);
    }
  });

  it("deepening plays a single legal action at once and refuses an empty position", () => {
    const model = createWallDashModel({ minGain: 1, maxWalls: 12, wallValue: 0.6, urgentRoute: 0 });
    const only = { ...model, actions: () => [step(cell(3, 5))] };
    expect(pickDeepening(only, viewFor(fresh()), makeRng(1), 3, 100)).toEqual(step(cell(3, 5)));
    const none = { ...model, actions: () => [] };
    expect(() => pickDeepening(none, viewFor(fresh()), makeRng(1), 3, 100)).toThrow(
      /no legal action/,
    );
  });

  it("walls placed by a search bot keep both routes open", () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const state = randomPosition(seed + 40, 20);
      if (core.outcome(state) !== null) continue;
      const action = pick(state, 2, seed);
      if (action.kind === "wall") {
        const next = core.apply(state, state.turn, action, { rng: makeRng(1) });
        expect(core.legalActions?.(next, next.turn).length).toBeGreaterThan(0);
      }
    }
  });

  it("uses a wall command the player could send", () => {
    expect(core.isLegal(fresh(), "p1", wall("flat", 2, 2))).toBe(true);
  });
});
