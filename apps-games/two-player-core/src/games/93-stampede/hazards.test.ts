import { describe, expect, it } from "vitest";
import {
  FIRST_ARRIVAL,
  GAP_END,
  GAP_START,
  HAZARD_KINDS,
  HORIZON_STEPS,
  LANE_HALF,
  TELEGRAPH_STEPS,
} from "./constants";
import {
  baseGap,
  distanceAt,
  enterStep,
  extendHazards,
  hazardView,
  hitDistance,
  makeHazard,
  nextArrival,
  overlaps,
  passStep,
  speedAt,
  telegraphStep,
} from "./hazards";
import { fresh, hazard, jump, makeRng, wait } from "./helpers.testkit";
import { core, SAFE_CENTRE } from "./index";
import type { Hazard, StampedeState } from "./types";

/** Every hazard of a round, made by running the clock for 80 s. */
const allHazards = (seed: number, seconds = 80): Hazard[] => {
  const made: Hazard[] = [];
  let next = FIRST_ARRIVAL;
  let id = 0;
  while (next < seconds * 60) {
    made.push(makeHazard(seed, id, next));
    next = nextArrival(seed, id, next);
    id += 1;
  }
  return made;
};

describe("93 stampede: hazard generator", () => {
  it("shrinks the base gap from 1.4 s to 0.9 s over 40 s and never below", () => {
    expect(baseGap(0)).toBe(GAP_START);
    expect(GAP_START).toBe(84);
    expect(GAP_END).toBe(54);
    expect(baseGap(1200)).toBe(Math.round((GAP_START + GAP_END) / 2));
    expect(baseGap(2400)).toBe(GAP_END);
    expect(baseGap(99_999)).toBe(GAP_END);
  });

  it("never lets two arrivals come closer than 0.9 s, and the gaps trend down", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const list = allHazards(seed);
      const gaps = list.slice(1).map((h, i) => h.arrive - (list[i]?.arrive ?? 0));
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(GAP_END);
      const early = gaps.slice(0, 6).reduce((a, b) => a + b, 0) / 6;
      const late = gaps.slice(-6).reduce((a, b) => a + b, 0) / 6;
      expect(early).toBeGreaterThan(late);
    }
  });

  it("starts the first hazard at 2 s and takes side and kind only from the seed", () => {
    const a = allHazards(3);
    expect(a[0]?.arrive).toBe(FIRST_ARRIVAL);
    expect(allHazards(3)).toEqual(a);
    expect(allHazards(4)).not.toEqual(a);
    expect(new Set(a.map((h) => h.side))).toEqual(new Set(["left", "right"]));
    expect(new Set(a.map((h) => h.kind))).toEqual(new Set(["boulder", "critter"]));
    expect(a.every((h) => h.id === a.indexOf(h))).toBe(true);
  });

  it("makes boulders at 240 pt/s and critters at 340 pt/s, 10% faster every 20 s", () => {
    expect(HAZARD_KINDS.boulder).toEqual({ speed: 240, radius: 22 });
    expect(HAZARD_KINDS.critter).toEqual({ speed: 340, radius: 16 });
    expect(speedAt("boulder", 0)).toBe(240);
    expect(speedAt("boulder", 1199)).toBe(240);
    expect(speedAt("boulder", 1200)).toBeCloseTo(264, 9);
    expect(speedAt("critter", 2400)).toBeCloseTo(408, 9);
    const list = allHazards(5);
    for (const h of list) expect(h.speed).toBe(speedAt(h.kind, h.arrive));
  });

  it("is the same list however the runners play", () => {
    const quiet = fresh(7);
    const busy = wait(jump(fresh(7), "p1"), 5);
    const idsQuiet = quiet.hazards.map((h) => [h.id, h.side, h.kind, h.arrive]);
    const idsBusy = busy.hazards.map((h) => [h.id, h.side, h.kind, h.arrive]);
    expect(idsBusy.slice(0, idsQuiet.length)).toEqual(idsQuiet);
  });

  it("keeps making hazards 10 s ahead of the clock as the round runs", () => {
    let state: StampedeState = fresh(2);
    for (let i = 0; i < 20; i += 1) {
      state = wait(
        {
          ...state,
          runners: {
            p1: { ...state.runners.p1, alive: true },
            p2: { ...state.runners.p2, alive: true },
          },
        },
        30,
      );
      const last = state.hazards.at(-1);
      expect(state.nextArrive).toBeGreaterThan(state.tick + HORIZON_STEPS);
      expect(last?.arrive ?? 0).toBeLessThanOrEqual(state.nextArrive);
      if (state.winner !== null) break;
    }
    const same = extendHazards(
      state.hazards,
      state.nextId,
      state.nextArrive,
      state.tick,
      state.seed,
    );
    expect(same.hazards).toBe(state.hazards);
  });
});

describe("93 stampede: hazard geometry", () => {
  it("telegraphs 0.6 s before the hazard enters the lane 180 pt out", () => {
    const h = hazard({ arrive: 200, speed: 240 });
    expect(enterStep(h)).toBe(200 - 45);
    expect(telegraphStep(h)).toBe(200 - 45 - TELEGRAPH_STEPS);
    expect(TELEGRAPH_STEPS).toBe(36);
    expect(distanceAt(h, enterStep(h))).toBeGreaterThanOrEqual(LANE_HALF - 0.01);
    expect(distanceAt(h, 200)).toBe(0);
    expect(distanceAt(h, 210)).toBeLessThan(0);
  });

  it("overlaps the runner's x range (20 pt) plus its own radius, symmetrically around the arrival", () => {
    const h = hazard({ arrive: 100, speed: 240 });
    expect(hitDistance(h)).toBe(42);
    expect(hitDistance(hazard({ kind: "critter", speed: 340 }))).toBe(36);
    expect(overlaps(h, 100)).toBe(true);
    expect(overlaps(h, 90)).toBe(true);
    expect(overlaps(h, 110)).toBe(true);
    expect(overlaps(h, 89)).toBe(false);
    expect(overlaps(h, 111)).toBe(false);
    expect(passStep(h)).toBe(111);
  });

  it("has a telegraph before every first sighting, even for the first hazard", () => {
    for (const kind of ["boulder", "critter"] as const) {
      const h = makeHazard(1, 0, FIRST_ARRIVAL);
      const other = { ...h, kind, speed: HAZARD_KINDS[kind].speed };
      expect(telegraphStep(other)).toBeGreaterThan(0);
    }
  });

  it("builds a view with the signed offset from the runner", () => {
    const left = hazardView(hazard({ side: "left", arrive: 100 }), 70);
    expect(left.x).toBeCloseTo(-120, 9);
    expect(left.eta).toBe(30);
    expect(left.telegraph).toBe(false);
    const right = hazardView(hazard({ side: "right", arrive: 100 }), 70);
    expect(right.x).toBeCloseTo(120, 9);
    expect(hazardView(hazard({ arrive: 100 }), 10).telegraph).toBe(true);
  });
});

describe("93 stampede: no unavoidable pair", () => {
  it("is survivable for 80 s by a runner that jumps at the best moment for every hazard", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      let state: StampedeState = fresh(seed);
      const plans = new Set<number>();
      let hits = 0;
      for (let tick = 0; tick < 80 * 60 && state.winner === null; tick += 1) {
        for (const h of state.hazards) {
          const at = Math.floor(h.arrive - SAFE_CENTRE);
          if (!plans.has(h.id) && at === state.tick) {
            plans.add(h.id);
            expect(core.isLegal(state, "p1", { type: "jump" })).toBe(true);
            state = jump(state, "p1");
            state = jump(state, "p2");
          }
        }
        state = wait(state, 1);
        if (!state.runners.p1.alive) hits += 1;
      }
      expect(hits).toBe(0);
      expect(state.runners.p1.cleared).toBeGreaterThan(40);
    }
  });

  it("keeps the rng out of the generator", () => {
    expect(fresh(1)).toEqual(
      core.init({ seed: 1, options: {}, rng: makeRng(1), firstSeat: "p2", mode: "bot", level: 2 }),
    );
  });
});
