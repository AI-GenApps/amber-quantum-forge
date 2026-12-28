import { describe, expect, it } from "vitest";
import {
  act,
  building,
  deepFreeze,
  fresh,
  makeRng,
  placeAll,
  run,
  solved,
} from "./helpers.testkit";
import {
  actionError,
  BEAT_TICKS,
  BELL_GRACE_TICKS,
  BUILD_LIMIT_TICKS,
  core,
  droppedAt,
  HOLD_TICKS,
  makePattern,
  meta as metadata,
  roundSettings,
  standing,
  type ToppingState,
} from "./index";

const place = (topping: number) => ({ type: "place", topping }) as const;
const bell = { type: "bell" } as const;
const undo = { type: "undo" } as const;
/** A topping that is not `t`, to build a wrong pizza. */
const other = (t: number): number => (t + 1) % 6;

describe("81 topping memory: set-up", () => {
  it("describes the game for the catalog", () => {
    expect(metadata).toEqual({
      id: 81,
      slug: "topping-memory",
      name: "Topping Memory",
      arch: "OT",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("81-topping-memory");
    expect(core.kind).toBe("realtime");
    expect(core.match).toMatchObject({ pointsToWin: 3, maxRounds: 5 });
    expect(core.passDevice).toBeUndefined();
  });

  it("shows three toppings 0.9 s apart in rounds 1 and 2, four 0.7 s apart in rounds 3 to 5", () => {
    expect(roundSettings(1)).toEqual({ k: 3, interval: 54 });
    expect(roundSettings(2)).toEqual({ k: 3, interval: 54 });
    for (const round of [3, 4, 5]) expect(roundSettings(round)).toEqual({ k: 4, interval: 42 });
    expect(fresh(1).k).toBe(3);
    expect(fresh(2).pattern).toHaveLength(3);
    expect(fresh(4).k).toBe(4);
    expect(fresh(5).pattern).toHaveLength(4);
  });

  it("draws the round when the shell does not pass one, giving both lengths", () => {
    const lengths = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const state = core.init({
        seed,
        options: {},
        rng: makeRng(seed),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      });
      lengths.add(state.k);
    }
    expect([...lengths].sort()).toEqual([3, 4]);
  });

  it("follows a round given on the init context, ahead of the options", () => {
    const init = (round: number, optionRound: number) =>
      core.init({
        seed: 3,
        options: { round: optionRound },
        rng: makeRng(3),
        firstSeat: "p1",
        mode: "friend",
        level: null,
        round,
      } as Parameters<typeof core.init>[0]);
    expect(init(1, 5).k).toBe(3);
    expect(init(4, 1).k).toBe(4);
  });

  it("ignores an unusable round option", () => {
    for (const round of [0, -1, 1.5, "3", null]) {
      const state = core.init({
        seed: 2,
        options: { round },
        rng: makeRng(2),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      });
      expect([3, 4]).toContain(state.k);
    }
  });

  it("makes patterns of toppings 0 to 5 with no kind used more than twice", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      for (const k of [3, 4]) {
        const pattern = makePattern(k, makeRng(seed));
        expect(pattern).toHaveLength(k);
        for (const t of pattern) expect([0, 1, 2, 3, 4, 5]).toContain(t);
        for (let t = 0; t < 6; t += 1) {
          expect(pattern.filter((x) => x === t).length).toBeLessThanOrEqual(2);
        }
      }
    }
    expect(
      new Set(Array.from({ length: 30 }, (_, s) => makePattern(4, makeRng(s)).join())).size,
    ).toBeGreaterThan(10);
  });

  it("is deterministic: the same seed gives the same pattern, another seed another", () => {
    expect(fresh(3, 7)).toEqual(fresh(3, 7));
    expect(fresh(3, 7).pattern).not.toEqual(fresh(3, 8).pattern);
  });
});

describe("81 topping memory: the timeline", () => {
  it("drops one topping every interval, holds the whole pattern, clears it, then opens the build", () => {
    const state = fresh(1);
    expect(state.phase).toBe("demo");
    expect(core.view(state, "p1").demo).toEqual([state.pattern[0]]);
    const at = (tick: number): ToppingState => run(state, tick);
    expect(core.view(at(53), "p1").demo).toEqual(state.pattern.slice(0, 1));
    expect(core.view(at(54), "p1").demo).toEqual(state.pattern.slice(0, 2));
    expect(core.view(at(108), "p1").demo).toEqual(state.pattern);
    expect(core.view(at(3 * 54 + HOLD_TICKS - 1), "p1").demo).toEqual(state.pattern);
    const beat = at(3 * 54 + HOLD_TICKS);
    expect(beat.phase).toBe("beat");
    expect(core.view(beat, "p1").demo).toBeNull();
    expect(at(state.buildAt - 1).phase).toBe("beat");
    expect(at(state.buildAt).phase).toBe("build");
    expect(state.buildAt).toBe(3 * 54 + HOLD_TICKS + BEAT_TICKS);
    expect(droppedAt(state, 0)).toBe(1);
    expect(droppedAt(state, state.buildAt)).toBe(0);
  });

  it("makes the demo about 3 to 4 seconds, then a 0.6 s beat", () => {
    for (const round of [1, 4]) {
      const state = fresh(round);
      const demoTicks = state.buildAt - BEAT_TICKS;
      expect(demoTicks / 60).toBeGreaterThan(3);
      expect(demoTicks / 60).toBeLessThan(4);
    }
    expect(BEAT_TICKS).toBe(36);
  });

  it("keeps both seats to act until the round is over", () => {
    expect(core.actor(fresh())).toBe("both");
    expect(core.actor(building())).toBe("both");
    const over = run(building(), BUILD_LIMIT_TICKS);
    expect(over.phase).toBe("over");
    expect(core.actor(over)).toBeNull();
    expect(run(over, 5)).toBe(over);
  });

  it("opens the build phase with a build tick of 0", () => {
    const state = building();
    expect(core.view(state, "p1").buildTicks).toBe(0);
    expect(core.view(state, "p1").closeIn).toBe(BUILD_LIMIT_TICKS);
    expect(core.view(run(state, 10), "p2").buildTicks).toBe(10);
    expect(core.view(fresh(), "p1").buildTicks).toBeNull();
    expect(core.view(fresh(), "p1").closeIn).toBeNull();
  });
});

describe("81 topping memory: building a pizza", () => {
  it("places toppings in order from spot 1, undoes the last one, and rings at k", () => {
    let state = building(1); // three toppings
    state = act(act(state, "p1", place(2)), "p1", place(4));
    expect(state.pizza.p1).toEqual([2, 4]);
    state = act(state, "p1", undo);
    expect(state.pizza.p1).toEqual([2]);
    state = act(act(state, "p1", undo), "p1", place(1));
    expect(state.pizza.p1).toEqual([1]);
    expect(state.pizza.p2).toEqual([]);
    expect(core.isLegal(state, "p1", bell)).toBe(false);
    state = placeAll(state, "p1", [3, 3]);
    expect(state.pizza.p1).toEqual([1, 3, 3]);
    expect(core.isLegal(state, "p1", bell)).toBe(true);
    const rung = act(state, "p1", bell);
    expect(rung.bells.p1).toBe(rung.tick);
    expect(rung.phase).toBe("build");
  });

  it("lets both seats build at the same time and never mixes their pizzas", () => {
    let state = building(3);
    state = act(state, "p1", place(0));
    state = act(state, "p2", place(5));
    state = act(state, "p2", place(5));
    expect(state.pizza).toEqual({ p1: [0], p2: [5, 5] });
    expect(standing(state)).toEqual({ p1: 1, p2: 2 });
  });

  it("does not change the state it is given", () => {
    const state = deepFreeze(building(3));
    expect(() => act(state, "p1", place(1))).not.toThrow();
    expect(() => run(state, 3)).not.toThrow();
  });
});

describe("81 topping memory: illegal inputs", () => {
  it("ignores taps before the build phase opens", () => {
    for (const state of [fresh(), run(fresh(), fresh().buildAt - 1)]) {
      expect(core.isLegal(state, "p1", place(0))).toBe(false);
      expect(core.isLegal(state, "p2", bell)).toBe(false);
      expect(actionError(state, "p1", place(0))).toMatch(/has not opened/);
    }
  });

  it("refuses a topping outside the tray", () => {
    const state = building();
    for (const topping of [-1, 6, 2.5, Number.NaN]) {
      expect(core.isLegal(state, "p1", place(topping))).toBe(false);
    }
    expect(actionError(state, "p1", place(9))).toMatch(/not a topping/);
  });

  it("refuses a place when the pizza is full, an undo on an empty pizza and an early bell", () => {
    const state = building(1);
    expect(core.isLegal(state, "p1", undo)).toBe(false);
    expect(actionError(state, "p1", undo)).toMatch(/nothing to take off/);
    expect(core.isLegal(state, "p1", bell)).toBe(false);
    expect(actionError(state, "p1", bell)).toMatch(/fill every spot/);
    const full = placeAll(state, "p1", [0, 1, 2]);
    expect(core.isLegal(full, "p1", place(3))).toBe(false);
    expect(actionError(full, "p1", place(3))).toMatch(/already filled/);
    expect(core.isLegal(full, "p1", undo)).toBe(true);
    expect(core.isLegal(full, "p1", bell)).toBe(true);
  });

  it("locks a pizza once its bell has rung, and refuses a second bell", () => {
    const state = act(placeAll(building(1), "p1", [0, 1, 2]), "p1", bell);
    for (const action of [place(0), undo, bell]) {
      expect(core.isLegal(state, "p1", action)).toBe(false);
    }
    expect(actionError(state, "p1", undo)).toMatch(/locked/);
    expect(core.isLegal(state, "p2", place(0))).toBe(true);
  });

  it("refuses everything after the round, and throws on a forced illegal apply", () => {
    const over = run(building(), BUILD_LIMIT_TICKS);
    expect(core.isLegal(over, "p1", place(0))).toBe(false);
    expect(actionError(over, "p2", bell)).toMatch(/round is over/);
    expect(() => act(building(), "p1", bell)).toThrow(/topping memory: fill every spot/);
    expect(core.isLegal(building(), "p1", { type: "juggle" } as never)).toBe(false);
  });
});

describe("81 topping memory: scoring a round", () => {
  /** p1 and p2 each place `mine` and `theirs` and ring in the given order. */
  const play = (
    mine: readonly number[] | "pattern",
    theirs: readonly number[] | "pattern",
    order: readonly ("p1" | "p2")[],
  ): ToppingState => {
    let state = building(1);
    const pizzas = {
      p1: mine === "pattern" ? state.pattern : mine,
      p2: theirs === "pattern" ? state.pattern : theirs,
    };
    state = placeAll(placeAll(state, "p1", pizzas.p1), "p2", pizzas.p2);
    for (const seat of order) {
      state = act(state, seat, bell);
      state = run(state, 1);
    }
    return state;
  };

  it("gives the round to the only seat with the whole pattern right", () => {
    const wrongOne = [other(fresh(1).pattern[0] as number), 0, 0];
    const a = play("pattern", wrongOne, ["p1", "p2"]);
    expect(core.outcome(a)).toEqual({ winner: "p1" });
    expect(a.correct).toEqual({ p1: true, p2: false });
    const b = play(wrongOne, "pattern", ["p1", "p2"]);
    expect(core.outcome(b)).toEqual({ winner: "p2" });
    expect(core.outcome(play("pattern", wrongOne, ["p2", "p1"]))).toEqual({ winner: "p1" });
  });

  it("gives two right pizzas to the seat that rang first", () => {
    expect(core.outcome(play("pattern", "pattern", ["p1", "p2"]))).toEqual({ winner: "p1" });
    expect(core.outcome(play("pattern", "pattern", ["p2", "p1"]))).toEqual({ winner: "p2" });
  });

  it("breaks a same-step tie with a coin drawn at the start, whatever order the bells were read in", () => {
    const winners = new Set<string>();
    for (let seed = 1; seed <= 30; seed += 1) {
      const start = building(1, seed);
      const ready = placeAll(placeAll(start, "p1", start.pattern), "p2", start.pattern);
      const a = act(act(ready, "p2", bell), "p1", bell);
      const b = act(act(ready, "p1", bell), "p2", bell);
      expect(a.bells.p1).toBe(a.bells.p2);
      expect(core.outcome(a)).toEqual({ winner: start.tieBreak });
      expect(core.outcome(b)).toEqual({ winner: start.tieBreak });
      winners.add(start.tieBreak);
    }
    expect([...winners].sort()).toEqual(["p1", "p2"]);
  });

  it("ends the round the moment both bells have rung", () => {
    let state = placeAll(placeAll(building(1), "p1", [0, 1, 2]), "p2", [3, 4, 5]);
    state = act(state, "p1", bell);
    expect(core.outcome(state)).toBeNull();
    state = act(state, "p2", bell);
    expect(state.phase).toBe("over");
    expect(core.outcome(state)).toEqual({ winner: "draw" });
    expect(state.correct).toEqual({ p1: false, p2: false });
  });

  it("scores nothing when both pizzas are wrong", () => {
    const wrong = [other(fresh(1).pattern[0] as number), 1, 2];
    expect(core.outcome(play(wrong, wrong, ["p1", "p2"]))).toEqual({ winner: "draw" });
  });

  it("closes 20 s after the first bell and counts the silent seat as wrong", () => {
    let state = building(1);
    state = act(solved(state, "p1"), "p1", bell);
    const rangAt = state.tick;
    const almost = run(state, BELL_GRACE_TICKS - 1);
    expect(almost.phase).toBe("build");
    expect(core.view(almost, "p2").closeIn).toBe(1);
    const closed = run(almost, 1);
    expect(closed.tick).toBe(rangAt + BELL_GRACE_TICKS);
    expect(closed.phase).toBe("over");
    expect(core.outcome(closed)).toEqual({ winner: "p1" });
  });

  it("does not count a right pizza that never rang", () => {
    let state = building(1);
    state = solved(state, "p1");
    state = act(placeAll(state, "p2", [other(state.pattern[0] as number), 0, 0]), "p2", bell);
    const closed = run(state, BELL_GRACE_TICKS);
    expect(closed.correct).toEqual({ p1: false, p2: false });
    expect(core.outcome(closed)).toEqual({ winner: "draw" });
  });

  it("closes 45 s after the build phase opened when nobody rings", () => {
    const state = building(1);
    expect(core.outcome(run(state, BUILD_LIMIT_TICKS - 1))).toBeNull();
    const closed = run(state, BUILD_LIMIT_TICKS);
    expect(closed.phase).toBe("over");
    expect(core.outcome(closed)).toEqual({ winner: "draw" });
    expect(closed.tick).toBe(state.buildAt + BUILD_LIMIT_TICKS);
  });

  it("caps a late first bell at 45 s too", () => {
    let state = run(building(1), BUILD_LIMIT_TICKS - 100);
    state = act(solved(state, "p2"), "p2", bell);
    const closed = run(state, 100);
    expect(closed.phase).toBe("over");
    expect(closed.tick).toBe(state.buildAt + BUILD_LIMIT_TICKS);
    expect(core.outcome(closed)).toEqual({ winner: "p2" });
  });
});

describe("81 topping memory: what a seat may see", () => {
  it("shows only the rival's count of toppings, never which ones", () => {
    let state = building(3);
    state = placeAll(state, "p2", [4, 4]);
    const view = core.view(state, "p1");
    expect(view.rivalPlaced).toBe(2);
    expect(view.pizza).toEqual([]);
    expect(view.result).toBeNull();
    expect(JSON.stringify(view)).not.toContain("pattern");
    const altered = placeAll(building(3), "p2", [1, 1]);
    expect(core.view(altered, "p1")).toEqual({ ...view, rivalPlaced: 2 });
  });

  it("never shows the pattern outside the demo until the round is over", () => {
    const state = building(3);
    expect(core.view(state, "p1").demo).toBeNull();
    expect(core.view(run(fresh(3), 20), "p2").demo).not.toBeNull();
    const over = run(state, BUILD_LIMIT_TICKS);
    const result = core.view(over, "p1").result;
    expect(result?.pattern).toEqual(state.pattern);
    expect(result?.pizza).toEqual({ p1: [], p2: [] });
    expect(core.view(over, "p2").winner).toBe("draw");
  });

  it("shows both seats which bells rang", () => {
    const state = act(solved(building(1), "p1"), "p1", bell);
    expect(core.view(state, "p2").bells).toEqual({ p1: true, p2: false });
    expect(core.view(state, "p1").bells).toEqual({ p1: true, p2: false });
  });
});
