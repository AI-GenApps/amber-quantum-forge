import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { context, dish, fresh, makeRng, table, tap, wait } from "./helpers.testkit";
import {
  core,
  DISH_LIFE_TICKS,
  dishAngle,
  FLASH_TICKS,
  halfOf,
  MAX_DISHES,
  MISS_LOCKOUT_TICKS,
  meta as metadata,
  POINTS_TO_WIN,
  RING_DEGREES_PER_STEP,
  type SushiAction,
  type SushiState,
  stepsInHalf,
} from "./index";

describe("42 sushi snatch: setup and metadata", () => {
  it("names the game and plays one round to 15", () => {
    expect(core.id).toBe("42-sushi-snatch");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(POINTS_TO_WIN).toBe(15);
    expect(metadata).toMatchObject({ id: 42, slug: "sushi-snatch", arch: "RT", hasBot: true });
    expect(metadata.minTouchPoints).toBe(2);
  });

  it("starts empty, with no points and nobody locked out", () => {
    const state = fresh();
    expect(state.dishes).toEqual([]);
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
    expect(state.locks).toEqual({ p1: 0, p2: 0 });
    expect(core.outcome(state)).toBeNull();
    expect(core.actor(state)).toBe("both");
  });

  it("is deterministic: the same seed gives the same table", () => {
    expect(wait(fresh(5), 900, makeRng(7))).toEqual(wait(fresh(5), 900, makeRng(7)));
    expect(fresh(5).rotation).not.toBe(fresh(6).rotation);
  });
});

describe("42 sushi snatch: the turntable", () => {
  it("turns 70 degrees a second", () => {
    const state = table([]);
    expect(wait(state, 60).rotation).toBeCloseTo(70, 6);
    expect(RING_DEGREES_PER_STEP).toBeCloseTo(70 / 60, 9);
  });

  it("splits at the centre line: 0 to 180 degrees is seat 1's half", () => {
    expect(halfOf(0)).toBe("p1");
    expect(halfOf(179.9)).toBe("p1");
    expect(halfOf(180)).toBe("p2");
    expect(halfOf(359)).toBe("p2");
    expect(dishAngle({ id: 1, kind: "slice", slot: 11, age: 0 }, 45)).toBe(15);
    expect(dishAngle({ id: 1, kind: "slice", slot: 0, age: 0 }, -10)).toBe(350);
    expect(stepsInHalf(90)).toBe(Math.floor(90 / RING_DEGREES_PER_STEP));
    expect(stepsInHalf(270)).toBe(Math.floor(90 / RING_DEGREES_PER_STEP));
    expect(stepsInHalf(179.99)).toBe(0);
  });

  it("hands a dish nobody eats to the other seat", () => {
    let state = table([dish(1, "slice", "p1")]);
    expect(core.view(state, "p1").dishes[0]?.mine).toBe(true);
    state = wait(state, 150);
    expect(state.dishes).toHaveLength(1);
    expect(core.view(state, "p1").dishes[0]?.mine).toBe(false);
    expect(core.view(state, "p2").dishes[0]?.mine).toBe(true);
  });

  it("brings a first dish after about half a second and then one every 0.6 to 1.2 s", () => {
    let state = fresh(3);
    const rng = makeRng(3);
    const spawnedAt: number[] = [];
    for (let i = 0; i < 1200; i += 1) {
      const before = state.nextId;
      state = core.step?.(state, { rng }) ?? state;
      // keep the table empty so the cap never blocks a dish
      state = { ...state, dishes: [] };
      if (state.nextId !== before) spawnedAt.push(state.tick);
    }
    expect(spawnedAt[0]).toBe(30);
    const gaps = spawnedAt.slice(1).map((at, i) => at - (spawnedAt[i] as number));
    expect(gaps.length).toBeGreaterThan(10);
    for (const gap of gaps) {
      expect(gap).toBeGreaterThanOrEqual(36);
      expect(gap).toBeLessThanOrEqual(72);
    }
  });

  it("never holds more than six dishes and never puts two on one slot", () => {
    let state = fresh(11);
    const rng = makeRng(11);
    let peak = 0;
    for (let i = 0; i < 3000; i += 1) {
      state = core.step?.(state, { rng }) ?? state;
      // refresh every dish so none expires and the ring fills up
      state = { ...state, dishes: state.dishes.map((d) => ({ ...d, age: 0 })) };
      peak = Math.max(peak, state.dishes.length);
      expect(new Set(state.dishes.map((d) => d.slot)).size).toBe(state.dishes.length);
    }
    expect(peak).toBe(MAX_DISHES);
  });

  it("mixes slices, rice balls and decoys roughly 55, 20 and 25 percent", () => {
    let state = fresh(21);
    const rng = makeRng(21);
    const counts = { slice: 0, rice: 0, decoy: 0 };
    let seen = 0;
    for (let i = 0; i < 120_000; i += 1) {
      const before = state.nextId;
      state = core.step?.(state, { rng }) ?? state;
      if (state.nextId !== before) {
        counts[(state.dishes.at(-1) as { kind: "slice" | "rice" | "decoy" }).kind] += 1;
        seen += 1;
      }
      state = { ...state, dishes: [] };
    }
    expect(seen).toBeGreaterThan(1500);
    expect(counts.slice / seen).toBeGreaterThan(0.5);
    expect(counts.slice / seen).toBeLessThan(0.6);
    expect(counts.rice / seen).toBeGreaterThan(0.16);
    expect(counts.rice / seen).toBeLessThan(0.24);
    expect(counts.decoy / seen).toBeGreaterThan(0.2);
    expect(counts.decoy / seen).toBeLessThan(0.3);
  });

  it("removes an uneaten dish after 8 seconds", () => {
    let state = table([dish(1, "slice", "p1", DISH_LIFE_TICKS - 2)]);
    state = wait(state, 1);
    expect(state.dishes).toHaveLength(1);
    state = wait(state, 1);
    expect(state.dishes).toHaveLength(0);
  });
});

describe("42 sushi snatch: eating", () => {
  it("scores a slice 1, a rice ball 3 and takes 1 for a decoy, never below zero", () => {
    let state = table([
      dish(1, "slice", "p1"),
      dish(2, "rice", "p1"),
      dish(3, "decoy", "p1"),
      dish(4, "decoy", "p2"),
    ]);
    state = tap(state, "p1", 3); // a decoy at 0 points stays at 0
    expect(state.scores.p1).toBe(0);
    state = tap(state, "p1", 1);
    expect(state.scores.p1).toBe(1);
    state = tap(state, "p1", 2);
    expect(state.scores.p1).toBe(4);
    state = tap(state, "p2", 4);
    expect(state.scores.p2).toBe(0);
    expect(state.dishes).toHaveLength(0);
  });

  it("takes a point off after a decoy when the seat has some", () => {
    let state = table([dish(1, "rice", "p1"), dish(2, "decoy", "p1")]);
    state = tap(state, "p1", 1);
    state = tap(state, "p1", 2);
    expect(state.scores.p1).toBe(2);
  });

  it("flashes the value for half a second", () => {
    let state = table([dish(1, "rice", "p2")]);
    state = tap(state, "p2", 1);
    expect(state.flashes.p2).toMatchObject({ value: 3, kind: "rice", age: 0 });
    expect(state.flashes.p1).toBeNull();
    state = wait(state, FLASH_TICKS - 1);
    expect(state.flashes.p2).not.toBeNull();
    state = wait(state, 1);
    expect(state.flashes.p2).toBeNull();
  });

  it("locks a seat out for 0.4 s after a tap on empty ring, and only that seat", () => {
    let state = table([dish(1, "slice", "p1"), dish(2, "slice", "p2")]);
    state = tap(state, "p1", null);
    expect(state.locks).toEqual({ p1: MISS_LOCKOUT_TICKS, p2: 0 });
    expect(core.isLegal(state, "p1", { type: "tap", dish: 1 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "tap", dish: null })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "tap", dish: 2 })).toBe(true);
    state = wait(state, MISS_LOCKOUT_TICKS - 1);
    expect(core.isLegal(state, "p1", { type: "tap", dish: 1 })).toBe(false);
    state = wait(state, 1);
    expect(core.isLegal(state, "p1", { type: "tap", dish: 1 })).toBe(true);
    expect(state.scores.p1).toBe(0);
  });

  it("lets a second finger tap a second dish when there is no lockout", () => {
    let state = table([dish(1, "slice", "p1"), dish(2, "slice", "p1")]);
    state = tap(tap(state, "p1", 1), "p1", 2);
    expect(state.scores.p1).toBe(2);
  });

  it("wins at 15 points, the first seat to get there, and freezes the table", () => {
    const dishes = Array.from({ length: 5 }, (_, i) => dish(i + 1, "rice", "p1"));
    let state: SushiState = {
      ...table([...dishes, dish(9, "rice", "p2")]),
      scores: { p1: 12, p2: 14 },
    };
    state = tap(state, "p1", 1);
    expect(state.scores.p1).toBe(15);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    // the other seat can no longer tap, even with a dish that would put it past 15
    expect(core.isLegal(state, "p2", { type: "tap", dish: 9 })).toBe(false);
    expect(wait(state, 5)).toEqual(state);
  });

  it("does not end the round for a seat sitting at 14, but a slice then wins it", () => {
    const state = { ...table([dish(1, "slice", "p2")]), scores: { p1: 0, p2: 14 } };
    expect(core.outcome(state)).toBeNull();
    expect(core.outcome(tap(state, "p2", 1))).toEqual({ winner: "p2" });
  });

  it("has no draw: the outcome is a win or nothing", () => {
    let state = table([dish(1, "slice", "p1")]);
    expect(core.outcome(state)).toBeNull();
    state = { ...state, scores: { p1: 14, p2: 14 } };
    expect(core.outcome(state)).toBeNull();
  });
});

describe("42 sushi snatch: illegal input", () => {
  const state = table([dish(1, "slice", "p1"), dish(2, "slice", "p2")]);
  const legal = (seat: "p1" | "p2", action: unknown): boolean =>
    core.isLegal(state, seat, action as SushiAction);

  it("refuses a dish in the rival half, an unknown dish and a bad id", () => {
    expect(legal("p1", { type: "tap", dish: 2 })).toBe(false);
    expect(legal("p2", { type: "tap", dish: 1 })).toBe(false);
    expect(legal("p1", { type: "tap", dish: 99 })).toBe(false);
    expect(legal("p1", { type: "tap", dish: 1.5 })).toBe(false);
    expect(legal("p1", { type: "tap", dish: "1" })).toBe(false);
    expect(legal("p1", { type: "tap" })).toBe(false);
  });

  it("refuses an unknown action and an unknown seat", () => {
    expect(legal("p1", { type: "throw" })).toBe(false);
    expect(legal("p1", null)).toBe(false);
    expect(legal("p3" as "p1", { type: "tap", dish: 1 })).toBe(false);
  });

  it("accepts a tap on own dish and a tap on empty ring", () => {
    expect(legal("p1", { type: "tap", dish: 1 })).toBe(true);
    expect(legal("p2", { type: "tap", dish: null })).toBe(true);
  });

  it("throws a clear error when apply is given an illegal tap", () => {
    expect(() => tap(state, "p1", 2)).toThrow(/42-sushi-snatch: p1 cannot tap/);
  });

  it("does not change the state it was given", () => {
    const before = JSON.stringify(state);
    tap(state, "p1", 1);
    tap(state, "p2", null);
    wait(state, 10);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("42 sushi snatch: legal actions and views", () => {
  it("lists a miss tap and the dishes in the seat's half", () => {
    const state = table([dish(1, "slice", "p1"), dish(2, "rice", "p2"), dish(3, "decoy", "p1")]);
    expect(core.legalActions?.(state, "p1")).toEqual([
      { type: "tap", dish: null },
      { type: "tap", dish: 1 },
      { type: "tap", dish: 3 },
    ]);
    expect(core.legalActions?.(state, "p2")).toEqual([
      { type: "tap", dish: null },
      { type: "tap", dish: 2 },
    ]);
    expect(core.legalActions?.({ ...state, locks: { p1: 5, p2: 0 } }, "p1")).toEqual([]);
    for (const action of core.legalActions?.(state, "p1") ?? []) {
      expect(core.isLegal(state, "p1", action)).toBe(true);
    }
  });

  it("shows kind, value, angle, half and time left for every dish", () => {
    const view = core.view(table([dish(1, "rice", "p1"), dish(2, "decoy", "p2")]), "p2");
    expect(view.you).toBe("p2");
    expect(view.dishes[0]).toMatchObject({ id: 1, kind: "rice", value: 3, half: "p1", angle: 30 });
    expect(view.dishes[1]).toMatchObject({ id: 2, kind: "decoy", value: -1, half: "p2" });
    expect(view.dishes[1]?.mine).toBe(true);
    expect(view.dishes[0]?.left).toBe(stepsInHalf(30));
  });

  it("reports the standing through score()", () => {
    const state = { ...table([]), scores: { p1: 4, p2: 7 } };
    expect(core.score?.(state)).toEqual({ p1: 4, p2: 7 });
  });
});

describe("42 sushi snatch: a match through the runner", () => {
  it("is one round: the first seat to 15 wins the match", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "tap", dish: null })).toBe(false); // countdown
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      runner.tick();
      const game = runner.state().game;
      // seat 1 eats everything it can, seat 2 sits still
      const target = game?.dishes.find((d) =>
        core.isLegal(game, "p1", { type: "tap", dish: d.id }),
      );
      if (target) runner.submit("p1", { type: "tap", dish: target.id });
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.round).toBe(1);
  });

  it("gives the same log for the same seed and inputs", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 9, mode: "friend", makeRng });
      runner.begin();
      for (let i = 0; i < 2500; i += 1) {
        runner.tick();
        const game = runner.state().game;
        const first = game?.dishes[0];
        if (game && first && i % 5 === 0) {
          runner.submit("p1", { type: "tap", dish: first.id });
          runner.submit("p2", { type: "tap", dish: first.id });
        }
      }
      return runner.log();
    };
    const a = play();
    expect(a.length).toBeGreaterThan(5);
    expect(play()).toEqual(a);
  });

  it("uses the context rng only: apply never needs it", () => {
    expect(tap(table([dish(1, "slice", "p1")]), "p1", 1).scores.p1).toBe(1);
    expect(context.rng).toBeDefined();
  });
});
