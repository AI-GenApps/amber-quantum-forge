import { describe, expect, it } from "vitest";
import { CAR_TUNING, createCarBot, steerAlong } from "./bot";
import { HALF_WIDTH, LAP } from "./constants";
import { fresh, makeRng, send, withCar } from "./helpers.testkit";
import { type CarAction, type CarState, core } from "./index";
import { aimFor, inCurve, tuningFor } from "./plan";
import { frameAt, pointAt } from "./track";

const LEVELS = [1, 2, 3] as const;
type Level = (typeof LEVELS)[number];

/** Both seats play their own bot; every pick must be legal. */
const drive = (
  levels: { p1: Level; p2: Level },
  seed: number,
  steps: number,
  start = fresh(seed),
) => {
  const bots = { p1: createCarBot(), p2: createCarBot() };
  const rng = makeRng(seed);
  const ctx = { rng: makeRng(seed + 1) };
  let state: CarState = start;
  const picked: CarAction[] = [];
  let worst = 0;
  for (let i = 0; i < steps && state.result === null; i += 1) {
    for (const seat of ["p1", "p2"] as const) {
      const action = bots[seat].pick(core.view(state, seat), rng, levels[seat]);
      if (action === null) continue;
      expect(core.isLegal(state, seat, action)).toBe(true);
      picked.push(action);
      state = send(state, seat, action);
    }
    state = core.step?.(state, ctx) ?? state;
    for (const seat of ["p1", "p2"] as const) {
      const c = state.cars[seat];
      worst = Math.max(worst, Math.abs(frameAt(c.x, c.y).lateral));
    }
  }
  return { state, picked, worst };
};

describe("39 circuit cars: bot legality", () => {
  it("is on the core", () => {
    expect(core.bot).toBeDefined();
  });

  it.each(LEVELS)("only sends legal steers at level %s, from either seat", (level) => {
    const { picked, state, worst } = drive({ p1: level, p2: level }, 10 + level, 1500);
    expect(picked.length).toBeGreaterThan(1000);
    for (const action of picked) {
      expect(action.type).toBe("steer");
      const { x, y } = action as { x: number; y: number };
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(1.0000001);
    }
    expect(worst).toBeLessThanOrEqual(HALF_WIDTH + 0.5);
    expect(state.cars.p1.dist).toBeGreaterThan(200);
    expect(state.cars.p2.dist).toBeGreaterThan(200);
  });

  it("sends nothing once the race is over", () => {
    const over = { ...fresh(), result: "p1" as const };
    expect(createCarBot().pick(core.view(over, "p2"), makeRng(1), 3)).toBeNull();
  });

  it("is repeatable for the same seed", () => {
    expect(drive({ p1: 2, p2: 3 }, 4, 600).picked).toEqual(drive({ p1: 2, p2: 3 }, 4, 600).picked);
  });
});

describe("39 circuit cars: bot pace", () => {
  const lapTicks = (level: Level): number => {
    const bot = createCarBot();
    const rng = makeRng(2);
    const ctx = { rng: makeRng(1) };
    let state = fresh(3);
    for (let i = 0; i < 4000; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, level);
      if (action) state = send(state, "p1", action);
      state = core.step?.(state, ctx) ?? state;
      if (state.cars.p1.laps >= 1) return i;
    }
    return 4000;
  };

  it("laps faster the higher the level, none slower than 14 seconds", () => {
    const [easy, medium, hard] = [lapTicks(1), lapTicks(2), lapTicks(3)];
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
    expect(easy).toBeLessThan(14 * 60);
    expect(hard).toBeGreaterThan(6.5 * 60);
  });

  it("keeps to the tuning table: caps 70%, 88%, 100%", () => {
    expect(CAR_TUNING[1].cap).toBe(0.7);
    expect(CAR_TUNING[2].cap).toBe(0.88);
    expect(CAR_TUNING[3].cap).toBe(1);
    expect(CAR_TUNING[1].noise).toBeGreaterThan(CAR_TUNING[2].noise);
    expect(CAR_TUNING[2].noise).toBeGreaterThan(CAR_TUNING[3].noise);
    expect(tuningFor(2)).toBe(CAR_TUNING[2]);
    for (const level of LEVELS) {
      const bot = createCarBot();
      const action = bot.pick(core.view(fresh(), "p1"), makeRng(1), level) as {
        x: number;
        y: number;
      };
      expect(Math.hypot(action.x, action.y)).toBeLessThanOrEqual(CAR_TUNING[level].cap + 1e-9);
    }
  });
});

describe("39 circuit cars: the plan", () => {
  it("heads for the racing line ahead and eases for a bend", () => {
    const straight = withCar(fresh(), "p1", { x: 30, y: 90, heading: -Math.PI / 2, speed: 30 });
    const a = aimFor(core.view(straight, "p1"), CAR_TUNING[2]);
    expect(a.heading).toBeCloseTo(-Math.PI / 2, 1);
    const bend = withCar(fresh(), "p1", { x: 33, y: 55, heading: -Math.PI / 2 + 0.5, speed: 30 });
    const b = aimFor(core.view(bend, "p1"), CAR_TUNING[2]);
    expect(b.throttle).toBeLessThan(a.throttle);
    expect(b.heading).toBeGreaterThan(-Math.PI / 2);
  });

  it("knows which parts of the lap are curves", () => {
    expect(inCurve(10)).toBe(false);
    expect(inCurve(60)).toBe(true);
    expect(inCurve(130)).toBe(false);
    expect(inCurve(200)).toBe(true);
    expect(inCurve(250)).toBe(false);
    expect(inCurve(LAP + 60)).toBe(true);
  });

  it("steers wide of a car in front in the same lane, except at level 1", () => {
    let state = withCar(fresh(), "p1", { x: 30, y: 100, heading: -Math.PI / 2, speed: 30 });
    state = withCar(state, "p2", { x: 31, y: 88, heading: -Math.PI / 2, speed: 5 });
    const view = core.view(state, "p1");
    const passing = aimFor(view, CAR_TUNING[2]);
    const blind = aimFor(view, CAR_TUNING[1]);
    expect(Math.abs(passing.heading - blind.heading)).toBeGreaterThan(0.05);
  });

  it("level 3 steers into a slower car on its outside in a bend, and only then", () => {
    const here = pointAt(70, 0);
    const out = pointAt(72, 4);
    let state = withCar(fresh(), "p1", { x: here.x, y: here.y, heading: here.heading, speed: 30 });
    state = withCar(state, "p2", { x: out.x, y: out.y, heading: out.heading, speed: 20 });
    const hard = aimFor(core.view(state, "p1"), { ...CAR_TUNING[3], passes: false });
    const toward = Math.atan2(out.y - here.y, out.x - here.x);
    expect(hard.heading).toBeCloseTo(toward, 6);
    const medium = aimFor(core.view(state, "p1"), { ...CAR_TUNING[2], passes: false });
    expect(medium.heading).not.toBeCloseTo(toward, 3);
    const same = withCar(state, "p2", { speed: 40 });
    expect(
      aimFor(core.view(same, "p1"), { ...CAR_TUNING[3], passes: false }).heading,
    ).not.toBeCloseTo(toward, 3);
  });

  it("turns a screen heading into a stick vector with y up", () => {
    const right = steerAlong(0, 1);
    expect(right.x).toBe(1);
    expect(right.y).toBeCloseTo(0, 9);
    const up = steerAlong(-Math.PI / 2, 0.5);
    expect(up.x).toBeCloseTo(0, 6);
    expect(up.y).toBeCloseTo(0.5, 6);
  });
});
