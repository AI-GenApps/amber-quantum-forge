import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import {
  cell,
  fireAt,
  fleetA,
  fleetB,
  fresh,
  makeRng,
  placed,
  randomPosition,
  ship,
  waterOf,
} from "./helpers.testkit";
import {
  chooseFleet,
  core,
  type FleetHuntAction,
  type FleetHuntState,
  type FleetHuntView,
  fleetError,
  fleetHuntBot,
  placementScore,
  probabilityMap,
  randomFleet,
  touchingPairs,
} from "./index";
import { fittingPlacements, knowledgeOf, neighbours } from "./knowledge";

const pick = (view: FleetHuntView, level: 1 | 2 | 3, seed: number): FleetHuntAction | null =>
  fleetHuntBot.pick(view, makeRng(seed), level);

const fired = (action: FleetHuntAction | null): number => {
  if (action?.kind !== "fire") throw new Error("expected a shot");
  return action.cell;
};

/** A shooting position where seat 1 has fired at the given cells of fleet B and seat 2 at water. */
const shotsOnB = (shots: readonly number[]): FleetHuntState => {
  let state = placed("p1", fleetA(), fleetB());
  const water = waterOf(fleetA());
  shots.forEach((at, i) => {
    state = fireAt(state, at);
    if (core.outcome(state) === null) state = fireAt(state, water[i] as number);
  });
  return state;
};

describe("96 fleet hunt: bot placement", () => {
  it.each(BOT_LEVELS)("level %s submits a valid fleet when it is asked to place", (level) => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const state = fresh("p1", seed);
      const action = pick(core.view(state, "p1"), level, seed);
      expect(action?.kind).toBe("fleet");
      expect(core.isLegal(state, "p1", action as FleetHuntAction)).toBe(true);
    }
  });

  it("places the same fleet for the same generator and a different one for another", () => {
    const view = core.view(fresh(), "p1");
    expect(pick(view, 2, 5)).toEqual(pick(view, 2, 5));
    expect(pick(view, 2, 5)).not.toEqual(pick(view, 2, 6));
  });

  it("hard keeps its ships apart more often than a random fleet does", () => {
    let hard = 0;
    let random = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      hard += touchingPairs(chooseFleet(makeRng(seed)));
      random += touchingPairs(randomFleet(makeRng(seed + 1000)));
    }
    expect(hard).toBeLessThan(random / 2);
    expect(fleetError(chooseFleet(makeRng(3)))).toBeNull();
  });

  it("scores touching ships down and a rim-and-middle mix up", () => {
    const apart = fleetA();
    const touching = [
      ship(0, 0, 4, true),
      ship(1, 0, 3, true),
      ship(2, 0, 3, true),
      ship(3, 0, 2, true),
    ];
    expect(touchingPairs(apart)).toBe(0);
    expect(touchingPairs(touching)).toBe(3);
    expect(placementScore(apart)).toBeGreaterThan(placementScore(touching));
    const endToEnd = [
      ship(0, 0, 4, true),
      ship(0, 4, 3, true),
      ship(2, 0, 3, true),
      ship(5, 5, 2, true),
    ];
    expect(touchingPairs(endToEnd)).toBe(1);
    const wrapNotTouching = [
      ship(0, 0, 4, true),
      ship(1, 4, 3, true),
      ship(3, 0, 3, true),
      ship(6, 6, 2, true),
    ];
    expect(touchingPairs(wrapNotTouching)).toBe(0);
  });

  it("does nothing when it is not its turn or the round is over", () => {
    const state = fresh();
    expect(pick(core.view(state, "p2"), 3, 1)).toBeNull();
    const over = { ...placed(), winner: "p1" as const };
    expect(pick(core.view(over, "p1"), 2, 1)).toBeNull();
  });
});

describe("96 fleet hunt: bot shots are legal at every level", () => {
  it.each(BOT_LEVELS)("level %s only fires at cells it has not fired at", (level) => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const state = randomPosition(seed, (seed * 7) % 90);
      if (core.outcome(state) !== null) continue;
      const action = pick(core.view(state, state.turn), level, seed);
      expect(core.isLegal(state, state.turn, action as FleetHuntAction)).toBe(true);
    }
  });

  it("plays the last open cell when only one is left", () => {
    const view: FleetHuntView = {
      ...core.view(placed(), "p1"),
      shots: Array.from({ length: 63 }, (_, i) => ({ cell: i, result: "miss" as const })),
    };
    for (const level of BOT_LEVELS) expect(fired(pick(view, level, 2))).toBe(63);
  });

  it("throws a clear message when every cell was already fired at", () => {
    const view: FleetHuntView = {
      ...core.view(placed(), "p1"),
      shots: Array.from({ length: 64 }, (_, i) => ({ cell: i, result: "miss" as const })),
    };
    expect(() => pick(view, 3, 1)).toThrow(/already fired/);
  });

  it("is deterministic for one generator", () => {
    const view = core.view(shotsOnB([cell(0, 5), cell(3, 3)]), "p1");
    for (const level of BOT_LEVELS) expect(pick(view, level, 4)).toEqual(pick(view, level, 4));
  });
});

describe("96 fleet hunt: what the bot works out from its view", () => {
  it("separates loose hits from sunk ships and lists the ships still afloat", () => {
    const view = core.view(shotsOnB([cell(0, 5), cell(0, 6), cell(4, 0)]), "p1");
    const k = knowledgeOf(view);
    expect(k.afloat).toEqual([4, 3, 3]);
    expect(k.loose).toEqual([cell(4, 0)]);
    expect(k.sunkCells.has(cell(0, 5))).toBe(true);
    expect(k.open).toHaveLength(64 - 3);
  });

  it("finds the neighbours of corner and middle cells", () => {
    expect(neighbours(0).sort((a, b) => a - b)).toEqual([1, 8]);
    expect(neighbours(63).sort((a, b) => a - b)).toEqual([55, 62]);
    expect(neighbours(cell(3, 3))).toHaveLength(4);
  });

  it("counts only placements that avoid misses and sunk ships", () => {
    const view = core.view(shotsOnB([cell(0, 5), cell(0, 6)]), "p1");
    const k = knowledgeOf(view);
    for (const { cells } of fittingPlacements(k, 2)) {
      expect(cells.some((c) => k.sunkCells.has(c))).toBe(false);
    }
    const fresh2 = knowledgeOf(core.view(placed(), "p1"));
    expect(fittingPlacements(fresh2, 4)).toHaveLength(2 * 5 * 8);
  });

  it("gives centre cells more weight than corners on an empty grid, and none to fired cells", () => {
    const map = probabilityMap(knowledgeOf(core.view(placed(), "p1")));
    expect(map[cell(3, 3)]).toBeGreaterThan(map[0] as number);
    const shot = knowledgeOf(core.view(shotsOnB([cell(3, 3)]), "p1"));
    expect(probabilityMap(shot)[cell(3, 3)]).toBe(0);
  });
});

describe("96 fleet hunt: bot behaviour by level", () => {
  const share = (
    view: FleetHuntView,
    level: 1 | 2 | 3,
    test: (at: number) => boolean,
    trials = 300,
  ) => {
    let hits = 0;
    for (let seed = 1; seed <= trials; seed += 1)
      if (test(fired(pick(view, level, seed)))) hits += 1;
    return hits / trials;
  };
  const opening = core.view(placed(), "p1");
  const oneHit = core.view(shotsOnB([cell(4, 0)]), "p1");
  const twoHits = core.view(shotsOnB([cell(4, 0), cell(5, 0)]), "p1");
  const near = (target: number) => (at: number) => neighbours(target).includes(at);

  it("easy follows a hit about half the time, otherwise fires anywhere", () => {
    const rate = share(oneHit, 1, near(cell(4, 0)));
    expect(rate).toBeGreaterThan(0.45);
    expect(rate).toBeLessThan(0.7);
    expect(share(opening, 1, near(cell(4, 0)))).toBeLessThan(0.1);
  });

  it("medium hunts on a checkerboard", () => {
    const rate = share(opening, 2, (at) => (Math.floor(at / 8) + (at % 8)) % 2 === 0);
    expect(rate).toBeGreaterThan(0.93);
  });

  it("medium works around a hit, then along the line once two hits line up", () => {
    expect(share(oneHit, 2, near(cell(4, 0)))).toBeGreaterThan(0.9);
    const along = (at: number) => at === cell(3, 0) || at === cell(6, 0);
    expect(share(twoHits, 2, along)).toBeGreaterThan(0.9);
  });

  it("medium extends a horizontal line and ignores an end that would wrap to the next row", () => {
    const hit = (at: number) => ({ cell: at, result: "hit" as const });
    const view: FleetHuntView = { ...opening, shots: [hit(cell(2, 6)), hit(cell(2, 7))] };
    expect(share(view, 2, (at) => at === cell(2, 5))).toBeGreaterThan(0.9);
    expect(share(view, 2, (at) => at === cell(3, 0))).toBeLessThan(0.05);
  });

  it("hard goes straight to the cells next to a hit, and along the line after two", () => {
    expect(share(oneHit, 3, near(cell(4, 0)))).toBe(1);
    const along = (at: number) => at === cell(3, 0) || at === cell(6, 0);
    expect(share(twoHits, 3, along)).toBe(1);
  });

  it("hard opens in the middle of the grid, where most ships fit", () => {
    const middle = (at: number) =>
      Math.floor(at / 8) >= 3 && Math.floor(at / 8) <= 4 && at % 8 >= 3 && at % 8 <= 4;
    expect(share(opening, 3, middle)).toBe(1);
  });
});
