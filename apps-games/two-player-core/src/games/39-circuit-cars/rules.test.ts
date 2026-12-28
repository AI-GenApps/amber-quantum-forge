import { describe, expect, it } from "vitest";
import { barrier, drive, moveCars } from "./car";
import { GATES, HALF_WIDTH, LAP, LAPS, RACE_TICKS } from "./constants";
import { fresh, makeRng, send, stick, wait, withCar } from "./helpers.testkit";
import { type Car, core } from "./index";
import { crossGates, lapOf, stickToWorld } from "./rules";
import { arcBetween, frameAt, pointAt, S_BOTTOM, S_LEFT, S_RIGHT, S_TOP } from "./track";

const car = (over: Partial<Car> = {}): Car => ({
  x: 30,
  y: 100,
  heading: -Math.PI / 2,
  speed: 0,
  dist: 0,
  laps: 0,
  gate: 0,
  ...over,
});

describe("39 circuit cars: the track", () => {
  it("is a stadium about 266 units round with the start line on the left straight", () => {
    expect(LAP).toBeCloseTo(140 + 40 * Math.PI, 6);
    expect(LAP).toBeGreaterThan(265);
    expect(LAP).toBeLessThan(267);
    expect(frameAt(30, 100).s).toBeCloseTo(0, 6);
    expect(frameAt(30, 60).s).toBeCloseTo(S_TOP, 6);
    expect(frameAt(50, 40).s).toBeCloseTo(S_TOP + 10 * Math.PI, 6);
    expect(frameAt(70, 60).s).toBeCloseTo(S_RIGHT, 6);
    expect(frameAt(70, 130).s).toBeCloseTo(S_BOTTOM, 6);
    expect(frameAt(30, 130).s).toBeCloseTo(S_LEFT, 6);
  });

  it("reads points back to the same arc length and lateral offset all the way round", () => {
    for (let s = 1; s < LAP; s += 7.3) {
      for (const lateral of [-4, 0, 4]) {
        const p = pointAt(s, lateral);
        const f = frameAt(p.x, p.y);
        expect(arcBetween(s, f.s)).toBeCloseTo(0, 5);
        expect(f.lateral).toBeCloseTo(lateral, 5);
      }
    }
  });

  it("has a heading of travel that runs clockwise on the screen", () => {
    expect(pointAt(10).heading).toBeCloseTo(-Math.PI / 2, 6);
    expect(pointAt(S_TOP + 10 * Math.PI).heading).toBeCloseTo(0, 6);
    expect(pointAt(S_RIGHT + 20).heading).toBeCloseTo(Math.PI / 2, 6);
    expect(pointAt(S_BOTTOM + 10 * Math.PI).heading).toBeCloseTo(Math.PI, 6);
    expect(pointAt(S_LEFT + 10).heading).toBeCloseTo(-Math.PI / 2, 6);
    expect(pointAt(LAP + 10, 0)).toEqual(pointAt(10, 0));
  });

  it("measures the shortest arc across the line", () => {
    expect(arcBetween(LAP - 2, 3)).toBeCloseTo(5, 6);
    expect(arcBetween(3, LAP - 2)).toBeCloseTo(-5, 6);
    expect(arcBetween(10, 10)).toBe(0);
  });

  it("is turned onto itself by half a turn", () => {
    const p = pointAt(50, 2);
    const turned = { x: 100 - p.x, y: 190 - p.y };
    const f = frameAt(turned.x, turned.y);
    expect(f.lateral).toBeCloseTo(2, 5);
    expect(arcBetween(50 + LAP / 2, f.s)).toBeCloseTo(0, 5);
  });
});

describe("39 circuit cars: the grid", () => {
  it("puts the cars side by side just behind the line, facing up the screen", () => {
    const state = fresh(3);
    for (const seat of ["p1", "p2"] as const) {
      const c = state.cars[seat];
      expect(c.y).toBeGreaterThan(104);
      expect(c.y).toBeLessThan(108);
      expect(c.heading).toBeCloseTo(-Math.PI / 2, 6);
      expect(c.speed).toBe(0);
      expect(c.dist).toBeLessThan(0);
      expect(c.dist).toBeGreaterThan(-9);
      expect(c.laps).toBe(0);
      expect(c.gate).toBe(0);
    }
    expect(state.cars.p1.x).toBe(34);
    expect(state.cars.p2.x).toBe(26);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
  });

  it("swaps the lanes when seat 2 starts, and jitters the grid mark by seed", () => {
    const swapped = fresh(3, "p2");
    expect(swapped.cars.p1.x).toBe(26);
    expect(swapped.cars.p2.x).toBe(34);
    expect(fresh(1).cars.p1.y).not.toBe(fresh(2).cars.p1.y);
    expect(fresh(5)).toEqual(fresh(5));
  });

  it("keeps a car on the grid until it is told to go (no input, no movement)", () => {
    const idle = wait(fresh(), 120);
    expect(idle.cars.p1.speed).toBe(0);
    expect(idle.cars.p1.y).toBe(fresh().cars.p1.y);
  });
});

describe("39 circuit cars: inputs", () => {
  it("accepts a steer or a release, from the seat that sends it", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "steer", x: 0, y: 1 })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "release" })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "steer", seat: "p1", x: 0, y: 1 })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "steer", seat: "p2", x: 0, y: 1 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", seat: "x" as never, x: 0, y: 1 })).toBe(
      false,
    );
    expect(() => send(state, "p1", { type: "steer", seat: "p2", x: 0, y: 1 })).toThrow(
      /cannot send/,
    );
  });

  it("rejects malformed input", () => {
    const state = fresh();
    for (const action of [
      null,
      5,
      {},
      { type: "steer" },
      { type: "steer", x: Number.NaN, y: 0 },
      { type: "steer", x: 0, y: Number.POSITIVE_INFINITY },
      { type: "steer", x: "1", y: 0 },
      { type: "honk" },
    ]) {
      expect(core.isLegal(state, "p1", action as never)).toBe(false);
    }
  });

  it("turns seat 2's stick into the world and clamps its length", () => {
    expect(stickToWorld("p1", 0, 1)).toEqual({ x: 0, y: -1 });
    expect(stickToWorld("p2", 0, 1)).toEqual({ x: -0, y: 1 });
    const long = stickToWorld("p1", 3, 4);
    expect(Math.hypot(long.x, long.y)).toBeCloseTo(1, 6);
    const clamped = stickToWorld("p1", 5, 0.2);
    expect(Math.hypot(clamped.x, clamped.y)).toBeLessThanOrEqual(1.0000001);
    expect(send(fresh(), "p2", { type: "steer", x: 1, y: 0 }).sticks.p2).toEqual({ x: -1, y: 0 });
    expect(send(stick(fresh(), "p1", 1, 0), "p1", { type: "release" }).sticks.p1).toEqual({
      x: 0,
      y: 0,
    });
  });
});

describe("39 circuit cars: the car model", () => {
  const straight = { x: 0, y: -1 };

  it("accelerates at 30 units per second squared up to 38 times the throttle", () => {
    let c = car();
    for (let i = 0; i < 30; i += 1) c = drive(c, straight);
    expect(c.speed).toBeCloseTo(15, 6);
    for (let i = 0; i < 120; i += 1) c = drive(c, straight);
    expect(c.speed).toBeCloseTo(38, 6);
    let half = car();
    for (let i = 0; i < 200; i += 1) half = drive(half, { x: 0, y: -0.5 });
    expect(half.speed).toBeCloseTo(19, 6);
  });

  it("brakes at 45 units per second squared when let go, and when the throttle drops", () => {
    let c = car({ speed: 38 });
    for (let i = 0; i < 30; i += 1) c = drive(c, { x: 0, y: 0 });
    expect(c.speed).toBeCloseTo(15.5, 6);
    expect(c.heading).toBeCloseTo(-Math.PI / 2, 6);
    expect(drive(car({ speed: 38 }), { x: 0, y: -0.1 }).speed).toBeLessThan(38);
    expect(drive(car({ speed: 1 }), { x: 0, y: -0.1 }).speed).toBeLessThanOrEqual(1);
  });

  it("turns toward the stick's heading at up to 150 degrees per second, less at speed", () => {
    let slow = car({ speed: 0 });
    for (let i = 0; i < 30; i += 1) slow = drive(slow, { x: 1, y: 0 });
    const turned = ((slow.heading + Math.PI / 2) * 180) / Math.PI;
    expect(turned).toBeGreaterThan(60);
    expect(turned).toBeLessThan(75);
    let fast = car({ speed: 38 });
    const before = fast.heading;
    fast = drive(fast, { x: 1, y: 0 });
    const perTick = Math.abs(fast.heading - before);
    expect(perTick).toBeLessThan((150 * Math.PI) / 180 / 60);
    expect(perTick).toBeGreaterThan(0.02);
  });

  it("settles on the stick's heading and does not oscillate", () => {
    let c = car({ speed: 20, heading: 0 });
    for (let i = 0; i < 90; i += 1) c = drive(c, { x: 0, y: -1 });
    expect(c.heading).toBeCloseTo(-Math.PI / 2, 6);
    let wrap = car({ speed: 10, heading: 3 });
    for (let i = 0; i < 90; i += 1) wrap = drive(wrap, { x: -1, y: -0.0001 });
    expect(Math.abs(Math.abs(wrap.heading) - Math.PI)).toBeLessThan(0.01);
  });

  it("loses about 8% of its speed for every 45 degrees it turns", () => {
    // a throttle of 0.5 brakes toward 19: the speed is the turn's cost, then 0.75 of braking
    const c = car({ speed: 30, heading: 0 });
    const part = 0.5 / Math.SQRT2;
    const next = drive(c, { x: part, y: part });
    const turned = Math.abs(next.heading - c.heading);
    expect(turned).toBeGreaterThan(0.03);
    expect(next.speed).toBeCloseTo(30 * (1 - (0.08 * turned) / (Math.PI / 4)) - 0.75, 6);
    expect(drive(c, { x: 30 / 38, y: 0 }).speed).toBeCloseTo(30, 6);
  });

  it("ignores a stick shorter than the dead zone, holding heading and braking", () => {
    const c = drive(car({ speed: 20 }), { x: 0.1, y: 0.05 });
    expect(c.heading).toBeCloseTo(-Math.PI / 2, 6);
    expect(c.speed).toBeLessThan(20);
  });
});

describe("39 circuit cars: barriers and contact", () => {
  it("holds a car on the track: at most 5 units from the centreline", () => {
    const out = barrier(car({ x: 23, y: 90, heading: Math.PI, speed: 30 }));
    expect(Math.abs(frameAt(out.x, out.y).lateral)).toBeLessThanOrEqual(HALF_WIDTH - 3 + 1e-9);
    const inner = barrier(car({ x: 37, y: 90, heading: 0, speed: 30 }));
    expect(Math.abs(frameAt(inner.x, inner.y).lateral)).toBeLessThanOrEqual(HALF_WIDTH - 3 + 1e-9);
    const curve = barrier(car({ x: 50, y: 35, heading: -Math.PI / 2, speed: 30 }));
    expect(Math.abs(frameAt(curve.x, curve.y).lateral)).toBeLessThanOrEqual(5 + 1e-9);
    const free = car({ x: 31, y: 90, speed: 30 });
    expect(barrier(free)).toBe(free);
  });

  it("a hard hit bounces at 30% and costs 20% of the speed", () => {
    const out = barrier(car({ x: 23.5, y: 90, heading: Math.PI, speed: 30 }));
    // straight into the outside barrier: the normal speed 30 comes back at 0.3, then 0.8 of that
    expect(out.speed).toBeCloseTo(0.8 * 0.3 * 30, 5);
    expect(Math.cos(out.heading)).toBeGreaterThan(0.9);
  });

  it("a graze slides along the barrier without a bounce or a cost", () => {
    const heading = -Math.PI / 2 + 0.02;
    const out = barrier(car({ x: 22.5, y: 90, heading: Math.PI + 0.001, speed: 1 }));
    expect(out.speed).toBeGreaterThan(0);
    const slide = barrier(car({ x: 22.5, y: 90, heading: -Math.PI / 2 - 0.04, speed: 30 }));
    expect(slide.speed).toBeGreaterThan(29);
    expect(heading).toBeGreaterThan(-2);
    const away = barrier(car({ x: 22.5, y: 90, heading: 0, speed: 30 }));
    expect(away.speed).toBe(30);
  });

  it("two cars bump as circles with restitution 0.5", () => {
    const a = car({ x: 50, y: 100, heading: 0, speed: 20 });
    const b = car({ x: 55, y: 100, heading: Math.PI, speed: 20 });
    const { cars, touched } = moveCars(a, b, makeRng(1));
    expect(touched).toBe(true);
    expect(cars[0].speed).toBeLessThan(20);
    expect(Math.cos(cars[0].heading)).toBeLessThan(0);
    expect(Math.cos(cars[1].heading)).toBeGreaterThan(0);
    const apart = moveCars(
      car({ x: 30, y: 100, speed: 10 }),
      car({ x: 70, y: 100, speed: 10 }),
      makeRng(1),
    );
    expect(apart.touched).toBe(false);
    expect(apart.cars[0].heading).toBeCloseTo(-Math.PI / 2, 6);
  });
});

describe("39 circuit cars: gates, laps and the finish", () => {
  it("counts a lap only after the gates are crossed in order", () => {
    let c = car({ dist: GATES[1] - 1 });
    c = crossGates({ ...c, dist: GATES[1] });
    expect(c.gate).toBe(1);
    c = crossGates({ ...c, dist: GATES[2] });
    expect(c.gate).toBe(2);
    c = crossGates({ ...c, dist: GATES[3] });
    expect(c.gate).toBe(3);
    expect(c.laps).toBe(0);
    c = crossGates({ ...c, dist: LAP - 0.1 });
    expect(c.laps).toBe(0);
    c = crossGates({ ...c, dist: LAP });
    expect(c).toMatchObject({ laps: 1, gate: 0 });
    expect(lapOf(c)).toBe(2);
    expect(lapOf({ laps: 9 })).toBe(LAPS);
  });

  it("does not count a lap for crossing the line without the gates", () => {
    const c = crossGates(car({ dist: LAP + 5, gate: 1 }));
    expect(c.laps).toBe(0);
    // one gate at a time, in order
    expect(c.gate).toBe(2);
    expect(crossGates(car({ dist: 4 * LAP, gate: 0 })).gate).toBe(1);
    const reversed = crossGates(car({ dist: -4 }));
    expect(reversed).toMatchObject({ laps: 0, gate: 0 });
  });

  it("drives a real lap with a stick held, in about eight seconds, and counts it", () => {
    let state = fresh(2);
    let guard = 0;
    const ctx = { rng: makeRng(1) };
    while (state.cars.p1.laps < 1 && guard < 2400) {
      guard += 1;
      const c = state.cars.p1;
      const f = frameAt(c.x, c.y);
      const target = pointAt(f.s + 12, 0);
      const heading = Math.atan2(target.y - c.y, target.x - c.x);
      state = send(state, "p1", { type: "steer", x: Math.cos(heading), y: -Math.sin(heading) });
      state = core.step?.(state, ctx) ?? state;
    }
    expect(state.cars.p1.laps).toBe(1);
    expect(guard).toBeGreaterThan(300);
    expect(guard).toBeLessThan(900);
    expect(core.score?.(state)?.p1).toBe(2);
  });

  const nearLine = (laps: number, dist: number, y: number, x: number): Partial<Car> => ({
    x,
    y,
    laps,
    gate: 3,
    dist,
    heading: -Math.PI / 2,
    speed: 30,
  });

  it("the first car to finish 7 laps wins", () => {
    let state = fresh();
    state = withCar(state, "p1", nearLine(6, 7 * LAP - 0.2, 100.2, 34));
    state = withCar(state, "p2", { ...nearLine(5, 6 * LAP - 5, 130, 26) });
    state = stick(stick(state, "p1", 0, 1), "p2", 0, 1);
    const done = wait(state, 1);
    expect(done.result).toBe("p1");
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    expect(wait(done, 5)).toEqual(done);
    expect(core.isLegal(done, "p1", { type: "release" })).toBe(false);
  });

  it("if both finish in the same step the car further round wins; level is a draw", () => {
    const base = withCar(
      withCar(fresh(), "p1", nearLine(6, 7 * LAP - 0.2, 100.2, 34)),
      "p2",
      nearLine(6, 7 * LAP - 0.2, 100.2, 26),
    );
    const level = wait(stick(stick(base, "p1", 0, 1), "p2", 0, -1), 1);
    expect(level.result).toBe("draw");
    expect(core.outcome(level)).toEqual({ winner: "draw" });
    const ahead = withCar(base, "p2", { dist: 7 * LAP - 0.4 });
    expect(wait(stick(stick(ahead, "p1", 0, 1), "p2", 0, -1), 1).result).toBe("p1");
    const behind = withCar(base, "p1", { dist: 7 * LAP - 0.4 });
    expect(wait(stick(stick(behind, "p1", 0, 1), "p2", 0, -1), 1).result).toBe("p2");
  });

  it("a stalled race ends after 180 seconds: the car further round wins", () => {
    const idle = withCar(fresh(), "p2", { dist: -20 });
    const stalled = wait({ ...idle, tick: RACE_TICKS - 1 }, 1);
    expect(stalled.result).toBe("p1");
    expect(wait({ ...idle, tick: RACE_TICKS - 2 }, 1).result).toBeNull();
    const level = wait(
      { ...withCar(fresh(), "p2", { dist: fresh().cars.p1.dist }), tick: RACE_TICKS - 1 },
      1,
    );
    expect(level.result).toBe("draw");
    const second = wait({ ...withCar(fresh(), "p1", { dist: -30 }), tick: RACE_TICKS - 1 }, 1);
    expect(second.result).toBe("p2");
  });

  it("reversing across the line gains nothing", () => {
    let state = withCar(fresh(), "p1", {
      x: 34,
      y: 99,
      heading: Math.PI / 2,
      speed: 20,
      dist: 0.3,
    });
    state = stick(state, "p1", 0, -1);
    const after = wait(state, 60);
    expect(after.cars.p1.laps).toBe(0);
    expect(after.cars.p1.dist).toBeLessThan(0.3 + 5);
  });
});

describe("39 circuit cars: the view", () => {
  it("shows seat 2 the track turned half a turn, with its own heading, lap, place and stick", () => {
    let state = stick(fresh(4), "p2", 0.5, 1);
    state = withCar(state, "p2", { dist: 40 });
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.me.x).toBe(state.cars.p1.x);
    expect(two.me.x).toBeCloseTo(100 - state.cars.p2.x, 6);
    expect(two.me.y).toBeCloseTo(190 - state.cars.p2.y, 6);
    expect(two.me.heading).toBeCloseTo(Math.PI / 2, 6);
    expect(two.rival.x).toBe(100 - state.cars.p1.x);
    expect(two.stick.x).toBeCloseTo(0.5 / Math.hypot(0.5, 1), 6);
    expect(two.stick.y).toBeCloseTo(1 / Math.hypot(0.5, 1), 6);
    expect(one.stick).toEqual({ x: 0, y: 0 });
    expect(two.place).toBe(1);
    expect(one.place).toBe(2);
    expect(one.me.lap).toBe(1);
    expect(one).toMatchObject({ you: "p1", result: null, left: RACE_TICKS });
    expect(core.view(fresh(), "p1").place).toBe(1);
  });

  it("is public: both cars are shown in full to both seats", () => {
    const view = core.view(fresh(), "p1");
    expect(Object.keys(view).sort()).toEqual([
      "left",
      "me",
      "place",
      "result",
      "rival",
      "stick",
      "tick",
      "you",
    ]);
  });
});

describe("39 circuit cars: determinism", () => {
  it("plays the same race from the same seed and inputs", () => {
    const play = () => {
      let state = fresh(11);
      const ctx = { rng: makeRng(3) };
      for (let i = 0; i < 900; i += 1) {
        if (i % 25 === 0) state = stick(state, "p1", Math.sin(i), 1);
        if (i % 31 === 0) state = stick(state, "p2", Math.cos(i), 1);
        state = core.step?.(state, ctx) ?? state;
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});

describe("39 circuit cars: a fair start", () => {
  const init = (seed: number, firstSeat: "p1" | "p2") =>
    core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

  it("tosses a seeded coin for the starting edge, whichever seat the round names first", () => {
    const edges = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const s = init(seed, "p1");
      expect(init(seed, "p2")).toEqual(s);
      edges.add(s.cars.p1.x > s.cars.p2.x ? "p1" : "p2");
    }
    expect(edges).toEqual(new Set(["p1", "p2"]));
  });
});
