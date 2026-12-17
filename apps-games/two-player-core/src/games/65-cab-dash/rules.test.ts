import { describe, expect, it } from "vitest";
import { lanePosition, occupiedLane, startCab } from "./cab";
import { fresh, makeRng, send, swipe, wait, withCab, withRows } from "./helpers.testkit";
import {
  CRASH_KEEP,
  CRUISE_SPEED,
  core,
  FINISH,
  FIRST_ROW,
  GUARD_TICKS,
  JUMP_REST_TICKS,
  JUMP_TICKS,
  LANE_TICKS,
  metadata,
  SPEED_CAP,
  STUMBLE_TICKS,
  VIEW_ROWS,
} from "./index";
import { makeTraffic } from "./traffic";

/** One car in the middle lane, 40 m ahead: the simplest road to crash on. */
const oneCar = (seed = 1) => withRows(fresh(seed), [{ z: 40, lanes: [1] }]);
/** The cab at cruising speed, so a test does not wait for the launch. */
const cruising = (state: ReturnType<typeof fresh>, seat: "p1" | "p2" = "p1") =>
  withCab(state, seat, { speed: CRUISE_SPEED });

describe("65 cab dash: metadata and setup", () => {
  it("describes the game and its match rules", () => {
    expect(metadata).toMatchObject({ id: 65, slug: "cab-dash", arch: "RP", hasBot: true });
    expect(core.id).toBe("65-cab-dash");
    expect(core.kind).toBe("realtime");
    expect(core.match).toMatchObject({ pointsToWin: 2, maxRounds: 3 });
  });

  it("starts both cabs at 0 m in the middle lane, stopped, on the same traffic", () => {
    const state = fresh();
    expect(state.cabs.p1).toEqual(startCab());
    expect(state.cabs.p2).toEqual(startCab());
    expect(state.cabs.p1).toMatchObject({ z: 0, speed: 0, lane: 1 });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    expect(core.view(state, "p1").rows).toEqual(core.view(state, "p2").rows);
  });

  it("builds traffic with a free lane in every row and 30 to 60 m between rows", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const rows = makeTraffic(makeRng(seed));
      expect(rows[0]?.z).toBe(FIRST_ROW);
      expect(rows.length).toBeGreaterThan(15);
      for (const [i, row] of rows.entries()) {
        expect(row.lanes.length).toBeGreaterThanOrEqual(1);
        expect(row.lanes.length).toBeLessThanOrEqual(2);
        expect(new Set(row.lanes).size).toBe(row.lanes.length);
        expect(row.z).toBeLessThanOrEqual(FINISH);
        const prev = rows[i - 1];
        if (prev) {
          expect(row.z - prev.z).toBeGreaterThanOrEqual(30);
          expect(row.z - prev.z).toBeLessThanOrEqual(60);
        }
      }
    }
  });

  it("mixes single and double rows and varies the lanes", () => {
    const rows = makeTraffic(makeRng(2));
    expect(rows.some((r) => r.lanes.length === 1)).toBe(true);
    expect(rows.some((r) => r.lanes.length === 2)).toBe(true);
    expect(new Set(rows.flatMap((r) => r.lanes)).size).toBe(3);
  });

  it("gives the same traffic for the same seed and other traffic for another", () => {
    expect(fresh(4).rows).toEqual(fresh(4).rows);
    expect(fresh(4).rows).not.toEqual(fresh(5).rows);
  });
});

describe("65 cab dash: speed", () => {
  it("launches from 0 to 30 m/s in 3 s, then gains 0.4 m/s every second", () => {
    const launched = wait(withRows(fresh(), []), 180);
    expect(launched.cabs.p1.speed).toBeCloseTo(30, 6);
    const later = wait(launched, 600);
    expect(later.cabs.p1.speed).toBeCloseTo(30 + 0.4 * 10, 2);
  });

  it("never passes the speed cap", () => {
    const state = wait(withCab(withRows(fresh(), []), "p1", { speed: SPEED_CAP - 0.001 }), 600);
    expect(state.cabs.p1.speed).toBe(SPEED_CAP);
  });

  it("covers about 1200 m in about 35 s on a clear road", () => {
    const clear = withRows(fresh(), []);
    let state = clear;
    while (state.winner === null) state = wait(state, 1);
    expect(state.tick / 60).toBeGreaterThan(33);
    expect(state.tick / 60).toBeLessThan(40);
  });
});

describe("65 cab dash: lanes", () => {
  it("moves one lane in 0.18 s and then rests in the new lane", () => {
    let state = swipe(cruising(fresh()), "p1", "left");
    expect(state.cabs.p1).toMatchObject({ lane: 0, from: 1, shift: LANE_TICKS });
    state = wait(state, LANE_TICKS - 1);
    expect(state.cabs.p1.shift).toBe(1);
    expect(lanePosition(state.cabs.p1)).toBeGreaterThan(0);
    expect(lanePosition(state.cabs.p1)).toBeLessThan(0.2);
    state = wait(state, 1);
    expect(state.cabs.p1).toMatchObject({ lane: 0, shift: 0 });
    expect(lanePosition(state.cabs.p1)).toBe(0);
  });

  it("occupies the nearer lane during a change", () => {
    let state = swipe(fresh(), "p1", "right");
    expect(occupiedLane(state.cabs.p1)).toBe(1);
    state = wait(state, 8);
    expect(occupiedLane(state.cabs.p1)).toBe(2);
  });

  it("cannot leave the road: a swipe at the edge does nothing", () => {
    const left = swipe(withCab(fresh(), "p1", { lane: 0, from: 0 }), "p1", "left");
    expect(left.cabs.p1).toMatchObject({ lane: 0, shift: 0 });
    const right = swipe(withCab(fresh(), "p1", { lane: 2, from: 2 }), "p1", "right");
    expect(right.cabs.p1).toMatchObject({ lane: 2, shift: 0 });
  });

  it("queues one swipe during a change and plays it when the change ends", () => {
    let state = swipe(swipe(fresh(), "p1", "left"), "p1", "right");
    expect(state.cabs.p1.queued).toBe(1);
    state = swipe(state, "p1", "right");
    expect(state.cabs.p1.queued).toBe(1);
    state = wait(state, LANE_TICKS);
    expect(state.cabs.p1).toMatchObject({ lane: 1, queued: null, shift: LANE_TICKS });
    state = wait(state, LANE_TICKS);
    expect(state.cabs.p1).toMatchObject({ lane: 1, shift: 0 });
  });

  it("drops a queued change that would leave the road", () => {
    let state = swipe(fresh(), "p1", "left");
    state = swipe(state, "p1", "left");
    expect(state.cabs.p1.queued).toBeNull();
    const edge = {
      ...state,
      cabs: { ...state.cabs, p1: { ...state.cabs.p1, queued: -1 as const } },
    };
    const done = wait(edge, LANE_TICKS);
    expect(done.cabs.p1).toMatchObject({ lane: 0, shift: 0, queued: null });
  });

  it("changes two lanes with two swipes", () => {
    let state = swipe(fresh(), "p1", "left");
    state = swipe(state, "p1", "left");
    expect(state.cabs.p1.queued).toBeNull();
    state = wait(withCab(fresh(), "p1", { lane: 0, from: 0 }), 1);
    state = swipe(swipe(state, "p1", "right"), "p1", "right");
    state = wait(state, LANE_TICKS * 2);
    expect(state.cabs.p1).toMatchObject({ lane: 2, shift: 0 });
  });
});

describe("65 cab dash: jumping", () => {
  it("is airborne for 0.55 s, then needs 0.4 s of rest", () => {
    let state = swipe(fresh(), "p1", "up");
    expect(state.cabs.p1.air).toBe(JUMP_TICKS);
    state = wait(state, JUMP_TICKS);
    expect(state.cabs.p1).toMatchObject({ air: 0, rest: JUMP_REST_TICKS });
    expect(state.events.p1).toContain("land");
    const again = swipe(state, "p1", "up");
    expect(again.cabs.p1.air).toBe(0);
    const rested = swipe(wait(state, JUMP_REST_TICKS), "p1", "up");
    expect(rested.cabs.p1.air).toBe(JUMP_TICKS);
  });

  it("ignores a second jump in the air and lane changes during a jump", () => {
    const state = swipe(fresh(), "p1", "up");
    expect(swipe(state, "p1", "up").cabs.p1.air).toBe(JUMP_TICKS);
    const sideways = swipe(state, "p1", "left");
    expect(sideways.cabs.p1).toMatchObject({ lane: 1, shift: 0 });
  });

  it("passes over a car while airborne", () => {
    let state = cruising(oneCar());
    state = wait(withCab(state, "p1", { z: 36, air: JUMP_TICKS }), 20);
    expect(state.cabs.p1.crashes).toBe(0);
    expect(state.cabs.p1.air).toBeGreaterThan(0);
  });

  it("crashes on landing when the landing still overlaps a car", () => {
    const state = wait(cruising(withCab(oneCar(), "p1", { z: 40.5, air: 3 })), 4);
    expect(state.cabs.p1.crashes).toBe(1);
    expect(state.cabs.p1.stumble).toBeGreaterThan(0);
    expect(state.events.p1).not.toContain("land");
  });

  it("lands cleanly beyond the car", () => {
    const state = wait(cruising(withCab(oneCar(), "p1", { z: 52, air: 3 })), 4);
    expect(state.cabs.p1.crashes).toBe(0);
  });
});

describe("65 cab dash: crashes", () => {
  it("drops the speed to 30 percent, stumbles for 0.4 s and knocks the car away", () => {
    let state = cruising(oneCar());
    let steps = 0;
    while (state.cabs.p1.crashes === 0 && steps < 120) {
      state = wait(state, 1);
      steps += 1;
    }
    const cab = state.cabs.p1;
    expect(cab.crashes).toBe(1);
    expect(state.events.p1).toContain("crash");
    expect(cab.lane).toBe(1);
    expect(cab.removed).toEqual([1]);
    expect(cab.stumble).toBe(STUMBLE_TICKS);
    expect(cab.speed).toBeLessThan(CRUISE_SPEED * CRASH_KEEP + 0.5);
    expect(core.view(state, "p1").rows).toEqual([]);
  });

  it("hits each car once: the cab drives on through the space of the car it knocked away", () => {
    let state = cruising(oneCar());
    state = wait(state, 200);
    expect(state.cabs.p1.crashes).toBe(1);
  });

  it("leaves the other seat's road untouched by a crash", () => {
    const state = wait(cruising(oneCar()), 85);
    expect(state.cabs.p1.crashes).toBe(1);
    expect(core.view(state, "p2").rows).toEqual([{ dist: 40 - state.cabs.p2.z, lanes: [1] }]);
  });

  it("does not hit a car in another lane", () => {
    const state = wait(swipe(cruising(oneCar()), "p1", "left"), 120);
    expect(state.cabs.p1.crashes).toBe(0);
  });

  it("ignores swipes while stumbling", () => {
    let state = wait(cruising(oneCar()), 85);
    expect(state.cabs.p1.stumble).toBeGreaterThan(0);
    const before = state.cabs.p1;
    state = swipe(swipe(state, "p1", "left"), "p1", "up");
    expect(state.cabs.p1).toEqual(before);
    state = wait(state, STUMBLE_TICKS);
    expect(swipe(state, "p1", "left").cabs.p1.shift).toBe(LANE_TICKS);
  });

  it("regains speed after a crash faster than it gains at cruise", () => {
    let state = wait(cruising(oneCar()), 85);
    const slow = state.cabs.p1.speed;
    state = wait(state, 60);
    expect(state.cabs.p1.speed).toBeGreaterThan(slow + 5);
  });

  it("can crash again into a second car", () => {
    const rows = [
      { z: 40, lanes: [1] },
      { z: 90, lanes: [1] },
    ];
    const state = wait(cruising(withRows(fresh(), rows)), 260);
    expect(state.cabs.p1.crashes).toBe(2);
  });
});

describe("65 cab dash: winning", () => {
  const clear = () => withRows(fresh(), []);

  it("is won by the first cab over the finish line", () => {
    const state = wait(withCab(clear(), "p2", { z: FINISH - 0.1, speed: 40 }), 1);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(core.actor(state)).toBeNull();
    const one = wait(withCab(clear(), "p1", { z: FINISH - 0.1, speed: 40 }), 1);
    expect(core.outcome(one)).toEqual({ winner: "p1" });
  });

  it("calls a replay with no point when both cross on the same step", () => {
    const state = wait(
      withCab(withCab(clear(), "p1", { z: FINISH - 0.1, speed: 40 }), "p2", {
        z: FINISH - 0.1,
        speed: 40,
      }),
      1,
    );
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("ends a stalled race at 75 s: the cab further along wins, level is a drawn replay", () => {
    const late = { ...clear(), tick: GUARD_TICKS - 1 };
    expect(core.outcome(wait(withCab(late, "p1", { z: 900 }), 1))).toEqual({ winner: "p1" });
    expect(core.outcome(wait(withCab(late, "p2", { z: 900 }), 1))).toEqual({ winner: "p2" });
    expect(core.outcome(wait(late, 1))).toEqual({ winner: "draw" });
    expect(core.outcome(wait({ ...late, tick: GUARD_TICKS - 2 }, 1))).toBeNull();
  });

  it("freezes once decided", () => {
    const done = wait(withCab(clear(), "p1", { z: FINISH - 0.1, speed: 40 }), 1);
    const later = wait(done, 30);
    expect(later.cabs).toEqual(done.cabs);
    expect(later.events).toEqual({ p1: [], p2: [] });
  });

  it("shows the distance in whole metres as the standing", () => {
    const state = withCab(clear(), "p1", { z: 123.9 });
    expect(core.score?.(state)).toEqual({ p1: 123, p2: 0 });
  });
});

describe("65 cab dash: illegal inputs", () => {
  const state = fresh();
  it.each([
    ["a swipe down", { type: "swipe", seat: "p1", dir: "down" }],
    ["an unknown type", { type: "tap", seat: "p1" }],
    ["another seat's swipe", { type: "swipe", seat: "p2", dir: "left" }],
    ["a missing direction", { type: "swipe", seat: "p1" }],
    ["no action", null],
  ])("refuses %s", (_name, action) => {
    expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(() => send(state, "p1", action as never)).toThrow(/65-cab-dash: p1/);
  });

  it("refuses an unknown seat and anything after the race is decided", () => {
    expect(
      core.isLegal(state, "p3" as never, { type: "swipe", seat: "p3", dir: "up" } as never),
    ).toBe(false);
    const done = wait(withCab(withRows(state, []), "p1", { z: FINISH - 0.1, speed: 40 }), 1);
    expect(core.isLegal(done, "p1", { type: "swipe", seat: "p1", dir: "up" })).toBe(false);
  });

  it("accepts all three swipes, even those the road ignores", () => {
    for (const dir of ["left", "right", "up"] as const) {
      expect(core.isLegal(state, "p2", { type: "swipe", seat: "p2", dir })).toBe(true);
    }
  });
});

describe("65 cab dash: views and determinism", () => {
  it("shows the next 8 rows with distances and the lanes that still hold a car", () => {
    const view = core.view(fresh(), "p1");
    expect(view.rows).toHaveLength(VIEW_ROWS);
    expect(view.rows[0]?.dist).toBe(FIRST_ROW);
    expect(view.finish).toBe(FINISH);
    expect(view.own).toMatchObject({ distance: 0, speed: 0, lane: 1, lanePos: 1, queued: null });
  });

  it("drops rows the cab has passed and shows the rival's progress", () => {
    const state = withCab(
      withRows(fresh(), [
        { z: 10, lanes: [0] },
        { z: 80, lanes: [2] },
      ]),
      "p1",
      {
        z: 30,
        speed: 20,
      },
    );
    const view = core.view(state, "p1");
    expect(view.rows).toEqual([{ dist: 50, lanes: [2] }]);
    expect(view.rival).toEqual({ distance: 0, speed: 0 });
    expect(core.view(state, "p2").rival).toEqual({ distance: 30, speed: 20 });
  });

  it("keeps a row in view while the cab still overlaps its cars", () => {
    const state = withCab(withRows(fresh(), [{ z: 30, lanes: [0] }]), "p1", { z: 33 });
    expect(core.view(state, "p1").rows).toEqual([{ dist: -3, lanes: [0] }]);
  });

  it("does not change the state it is given", () => {
    const before = fresh();
    const copy = JSON.stringify(before);
    swipe(before, "p1", "left");
    wait(before, 5);
    expect(JSON.stringify(before)).toBe(copy);
  });

  it("gives the same race for the same inputs at the same steps", () => {
    const play = () => {
      let state = fresh(6);
      for (let i = 0; i < 1500 && state.winner === null; i += 1) {
        if (i % 37 === 0) state = swipe(state, "p1", i % 3 === 0 ? "left" : "right");
        if (i % 53 === 0) state = swipe(state, "p2", "up");
        state = wait(state, 1);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});
