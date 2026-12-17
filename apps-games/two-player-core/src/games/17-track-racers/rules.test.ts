import { describe, expect, it } from "vitest";
import { fresh, throttle, wait, withCar } from "./helpers.testkit";
import { core, metadata } from "./index";
import { applyThrottle, stepCar } from "./rules";
import { aheadOf, flamesAt, insideBend, lapPosition, lapsDone } from "./track";

describe("17 track racers: metadata and setup", () => {
  it("exports the id, kind, match setup and catalog metadata", () => {
    expect(core.id).toBe("17-track-racers");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 17,
      slug: "track-racers",
      name: "Track Racers",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts both cars on the line, still, with both seats free to act", () => {
    const state = fresh();
    for (const seat of ["p1", "p2"] as const) {
      expect(state.cars[seat]).toEqual({ s: 0, speed: 0, heat: 0, spin: 0, throttle: false });
    }
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });
});

describe("17 track racers: the track", () => {
  it("reports bends, distances and lap counts along a lap", () => {
    expect(aheadOf(0)).toMatchObject({ bend: 0, inside: false, distance: 400, bendId: 0 });
    expect(aheadOf(399)).toMatchObject({ inside: false, distance: 1 });
    expect(aheadOf(400)).toMatchObject({ bend: 0, inside: true, distance: 300 });
    expect(aheadOf(700)).toMatchObject({ bend: 1, inside: false, distance: 400, bendId: 1 });
    expect(aheadOf(1100)).toMatchObject({ bend: 1, inside: true, distance: 300 });
    expect(aheadOf(1400 + 100)).toMatchObject({ bend: 0, inside: false, distance: 300, bendId: 2 });
    expect(aheadOf(2800 + 1200)).toMatchObject({ bend: 1, inside: true, bendId: 5 });
  });

  it("knows lap position, laps done and whether a point is in a bend", () => {
    expect(lapPosition(1450)).toBe(50);
    expect(lapsDone(1399.9)).toBe(0);
    expect(lapsDone(1400)).toBe(1);
    expect([399, 400, 699, 700, 1099, 1100, 1399].map(insideBend)).toEqual([
      false,
      true,
      true,
      false,
      false,
      true,
      true,
    ]);
  });

  it("shows flames only above the safe speed, in a bend or 120 units before one", () => {
    expect(flamesAt(300, 200, 170)).toBe(true); // 100 before bend A
    expect(flamesAt(200, 200, 170)).toBe(false); // 200 before it
    expect(flamesAt(500, 200, 170)).toBe(true); // inside
    expect(flamesAt(500, 170, 170)).toBe(false); // at the safe speed
    expect(flamesAt(900, 250, 170)).toBe(false); // mid straight
  });
});

describe("17 track racers: driving", () => {
  it("speeds up at 150 units/s squared while the finger is down", () => {
    const state = wait(throttle(fresh(), "p1", true), 60);
    expect(state.cars.p1.speed).toBeCloseTo(150, 5);
    expect(state.cars.p2.speed).toBe(0);
    expect(state.cars.p1.s).toBeGreaterThan(0);
    expect(state.tick).toBe(60);
  });

  it("slows at 200 units/s squared with the finger up and never goes below 0", () => {
    const rolling = withCar(fresh(), "p1", { speed: 100 });
    expect(wait(rolling, 15).cars.p1.speed).toBeCloseTo(50, 5);
    expect(wait(rolling, 120).cars.p1.speed).toBe(0);
  });

  it("tops out at 300 units/s", () => {
    const state = withCar(throttle(fresh(), "p1", true), "p1", { speed: 299.9 });
    expect(wait(state, 30).cars.p1.speed).toBe(300);
  });

  it("gives each car its own lane: cars at the same spot do not block each other", () => {
    let state = throttle(throttle(fresh(), "p1", true), "p2", true);
    state = wait(state, 120);
    expect(state.cars.p1.s).toBeCloseTo(state.cars.p2.s, 9);
    expect(state.cars.p1.speed).toBeCloseTo(state.cars.p2.speed, 9);
  });

  it("does not change the previous state when applying or stepping", () => {
    const state = fresh();
    const frozen = JSON.stringify(state);
    throttle(state, "p1", true);
    wait(state, 5);
    expect(JSON.stringify(state)).toBe(frozen);
  });

  it("allows the same finger state twice, which changes nothing", () => {
    const down = throttle(fresh(), "p2", true);
    expect(core.isLegal(down, "p2", { type: "throttle", on: true })).toBe(true);
    expect(applyThrottle(down, "p2", { type: "throttle", on: true })).toEqual(down);
  });
});

describe("17 track racers: heat and spin-outs", () => {
  const inBend = { s: 450, speed: 250, throttle: true };

  it("fills the meter in 0.7 s above the safe speed inside a bend", () => {
    const state = withCar(fresh(), "p1", { ...inBend, speed: 300 });
    const half = wait(state, 21);
    expect(half.cars.p1.heat).toBeCloseTo(0.5, 1);
    expect(half.cars.p1.spin).toBe(0);
  });

  it("spins the car out when the meter is full: speed 0, 1.0 s still, meter reset, laps kept", () => {
    let state = withCar(fresh(), "p1", { ...inBend, s: 1850, speed: 300 });
    state = wait(state, 42);
    const car = state.cars.p1;
    expect(car.spin).toBe(60);
    expect(car.speed).toBe(0);
    expect(car.heat).toBe(0);
    expect(lapsDone(car.s)).toBe(1);
    expect(core.view(state, "p2").cars.p1.spinning).toBe(true);
    const still = wait(state, 30);
    expect(still.cars.p1.s).toBe(car.s);
    expect(still.cars.p1.spin).toBe(30);
    const moving = wait(state, 60);
    expect(moving.cars.p1.spin).toBe(0);
    expect(moving.cars.p1.s).toBe(car.s);
    expect(wait(moving, 30).cars.p1.speed).toBeGreaterThan(0); // throttle was still down
  });

  it("ignores the finger during a spin-out and records it for afterwards", () => {
    const spun = withCar(fresh(), "p1", { spin: 10, throttle: true });
    expect(wait(spun, 5).cars.p1.speed).toBe(0);
    const lifted = throttle(spun, "p1", false);
    expect(lifted.cars.p1.throttle).toBe(false);
  });

  it("drains twice as fast at or below the safe speed, and outside bends", () => {
    const hot = withCar(fresh(), "p1", { s: 450, speed: 150, heat: 0.5 });
    expect(wait(hot, 10).cars.p1.heat).toBeCloseTo(0.5 - (10 * 2) / 42, 5);
    const straight = withCar(fresh(), "p1", { s: 800, speed: 280, heat: 0.4 });
    expect(wait(straight, 5).cars.p1.heat).toBeLessThan(0.4);
    expect(wait(withCar(fresh(), "p1", { heat: 0.01 }), 5).cars.p1.heat).toBe(0);
  });

  it("does not heat up above the safe speed on a straight", () => {
    const straight = withCar(fresh(), "p1", { s: 800, speed: 300, throttle: true });
    expect(wait(straight, 30).cars.p1.heat).toBe(0);
  });

  it("stays below a spin-out when the car coasts through a bend from top speed", () => {
    const state = withCar(fresh(), "p1", { s: 400, speed: 300 });
    let next = state;
    for (let i = 0; i < 60; i += 1) next = wait(next, 1);
    expect(next.cars.p1.spin).toBe(0);
  });

  it("steps a single car on its own", () => {
    const car = stepCar({ s: 0, speed: 0, heat: 0, spin: 0, throttle: true });
    expect(car.speed).toBeCloseTo(2.5, 9);
  });
});

describe("17 track racers: winning, drawing and the guard", () => {
  const nearLine = { s: 4199.9, speed: 300, throttle: true };

  it("gives the round to the first car over three laps", () => {
    const state = wait(withCar(fresh(), "p2", nearLine), 1);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(core.actor(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 3 });
    const other = wait(withCar(fresh(), "p1", nearLine), 1);
    expect(core.outcome(other)).toEqual({ winner: "p1" });
    expect(core.score?.(other)).toEqual({ p1: 3, p2: 0 });
  });

  it("does not finish before 4200 units", () => {
    const state = wait(withCar(fresh(), "p1", { ...nearLine, s: 4190, speed: 10 }), 1);
    expect(core.outcome(state)).toBeNull();
  });

  it("gives a same-step finish to the car that went further", () => {
    let state = withCar(fresh(), "p1", nearLine);
    state = withCar(state, "p2", { ...nearLine, s: 4199.95 });
    expect(core.outcome(wait(state, 1))).toEqual({ winner: "p2" });
  });

  it("gives an exact same-step tie to the seat that moves first this round", () => {
    for (const firstSeat of ["p1", "p2"] as const) {
      let state = fresh(1, firstSeat);
      state = withCar(withCar(state, "p1", nearLine), "p2", nearLine);
      expect(core.outcome(wait(state, 1))).toEqual({ winner: firstSeat });
    }
  });

  it("ends a stalled race after 60 s in favour of the seat further along", () => {
    let state = withCar(fresh(), "p2", { s: 100 });
    state = { ...state, tick: 3599 };
    expect(core.outcome(state)).toBeNull();
    const ended = wait(state, 1);
    expect(core.outcome(ended)).toEqual({ winner: "p2" });
    const flipped = wait({ ...withCar(fresh(), "p1", { s: 50 }), tick: 3599 }, 1);
    expect(core.outcome(flipped)).toEqual({ winner: "p1" });
  });

  it("calls a stalled race with equal distance a drawn round with no point", () => {
    const ended = wait({ ...fresh(), tick: 3599 }, 1);
    expect(core.outcome(ended)).toEqual({ winner: "draw" });
  });

  it("freezes the state once the race is decided", () => {
    const done = wait(withCar(fresh(), "p1", nearLine), 1);
    expect(wait(done, 10)).toEqual(done);
  });
});

describe("17 track racers: illegal input", () => {
  it("refuses input after the race is decided", () => {
    const done = wait(withCar(fresh(), "p1", { s: 4199.9, speed: 300, throttle: true }), 1);
    expect(core.isLegal(done, "p1", { type: "throttle", on: false })).toBe(false);
  });

  it("refuses malformed actions and unknown seats", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "throttle", on: "yes" as never })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "brake" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p3" as never, { type: "throttle", on: true })).toBe(false);
  });
});

describe("17 track racers: views", () => {
  it("shows both cars, but only the seat's own heat, spin-out and throttle", () => {
    let state = withCar(fresh(), "p1", { heat: 0.4, spin: 0, s: 500, speed: 120, throttle: true });
    state = withCar(state, "p2", { heat: 0.8, spin: 20, s: 1500, speed: 0 });
    const one = core.view(state, "p1");
    expect(one.you).toBe("p1");
    expect(one.heat).toBe(0.4);
    expect(one.spin).toBe(0);
    expect(one.throttle).toBe(true);
    expect(one.cars.p2).toEqual({ s: 1500, laps: 1, speed: 0, spinning: true });
    expect(one.ahead.inside).toBe(true);
    const two = core.view(state, "p2");
    expect(two.heat).toBe(0.8);
    expect(two.spin).toBe(20);
    expect(two.ahead).toEqual(aheadOf(1500));
    expect(JSON.stringify(one)).not.toContain("0.8");
  });

  it("caps the laps shown at three", () => {
    const state = withCar(fresh(), "p1", { s: 4300 });
    expect(core.view(state, "p1").cars.p1.laps).toBe(3);
  });
});

describe("17 track racers: determinism", () => {
  it("plays the same inputs to the same state, whatever the seed", () => {
    const play = (seed: number) => {
      let state = fresh(seed);
      for (let i = 0; i < 400; i += 1) {
        if (i % 90 === 0) state = throttle(state, "p1", i % 180 === 0);
        if (i % 70 === 0) state = throttle(state, "p2", i % 140 === 0);
        state = wait(state, 1);
      }
      return state;
    };
    expect(play(1)).toEqual(play(1));
    expect(play(1)).toEqual(play(9));
  });
});
