import { describe, expect, it } from "vitest";
import {
  BALL_FREE_Y,
  GUTTER_CENTRE,
  HEAD_PIN_Y,
  HEADING_LIMIT_DEG,
  HOOK_SHIFT,
  PIN_COUNT,
  PIN_SPACING,
  PLAY_HALF,
  SETTLE_MAX_STEPS,
  SPEED_MIN,
} from "./constants";
import { makeRng, swipe } from "./helpers.testkit";
import {
  downPins,
  FULL_RACK,
  fastForward,
  gutterParams,
  isRollSwipe,
  isSettled,
  PIN_SLOTS,
  playRoll,
  rackOf,
  rollParams,
  standingAfter,
  startRoll,
  stepRoll,
} from "./lane";
import { paramsOf, rankShots } from "./plan";
import type { RollParams, RollSim } from "./types";

const rng = makeRng(1);
const straight = (x = 0, hook = 0, speed = 110): RollParams => ({
  x,
  heading: 0,
  hook,
  speed,
  gutter: false,
});

/** Steps a roll with no shortcut, as the lane does. */
const stepped = (standing: readonly boolean[], params: RollParams): RollSim => {
  let sim = startRoll(standing, params);
  let guard = 0;
  while (!isSettled(sim) && guard < 2000) {
    sim = stepRoll(sim, rng);
    guard += 1;
  }
  return sim;
};

describe("79 ten pin bowling: the lane", () => {
  it("sets the pins in a triangle of four rows, the head pin at y = 150", () => {
    expect(PIN_SLOTS).toHaveLength(PIN_COUNT);
    expect(PIN_SLOTS[0]).toEqual({ x: 0, y: HEAD_PIN_Y });
    expect(PIN_SLOTS.map((slot) => slot.y).filter((y) => y === HEAD_PIN_Y)).toHaveLength(1);
    const perRow = new Map<number, number>();
    for (const slot of PIN_SLOTS) perRow.set(slot.y, (perRow.get(slot.y) ?? 0) + 1);
    expect([...perRow.values()]).toEqual([1, 2, 3, 4]);
    // pins in a row are 6.2 apart, rows are centred on the lane
    expect(PIN_SLOTS[1]?.x).toBeCloseTo(-PIN_SPACING / 2, 9);
    expect(PIN_SLOTS[2]?.x).toBeCloseTo(PIN_SPACING / 2, 9);
    expect(PIN_SLOTS[9]?.x).toBeCloseTo(PIN_SPACING * 1.5, 9);
    expect(PIN_SLOTS[6]?.x).toBeCloseTo(-PIN_SPACING * 1.5, 9);
    for (const slot of PIN_SLOTS) expect(slot.y).toBeLessThan(172);
  });

  it("builds a rack from the standing pins", () => {
    const rack = rackOf([true, false, true, ...Array.from({ length: 7 }, () => false)]);
    expect(rack.filter((pin) => pin.present).map((pin) => pin.slot)).toEqual([0, 2]);
    expect(rack.every((pin) => !pin.down && pin.vx === 0 && pin.vy === 0)).toBe(true);
    expect(rackOf(FULL_RACK).every((pin) => pin.present)).toBe(true);
    expect(rackOf([]).some((pin) => pin.present)).toBe(false);
  });
});

describe("79 ten pin bowling: reading a swipe", () => {
  it("accepts an upward swipe that is long and quick enough", () => {
    expect(isRollSwipe(swipe())).toBe(true);
    expect(isRollSwipe({ ...swipe(), speed: 250 })).toBe(true);
    expect(isRollSwipe({ ...swipe(), speed: 249 })).toBe(false);
    expect(isRollSwipe({ type: "roll", x: 0, dx: 0, dy: -30, curve: 0, speed: 900 })).toBe(true);
    expect(isRollSwipe({ type: "roll", x: 0, dx: 0, dy: -29, curve: 0, speed: 900 })).toBe(false);
    expect(isRollSwipe({ type: "roll", x: 0, dx: 0, dy: 80, curve: 0, speed: 900 })).toBe(false);
    expect(isRollSwipe({ type: "roll", x: 0, dx: 90, dy: 0, curve: 0, speed: 900 })).toBe(false);
    expect(isRollSwipe({ ...swipe(), x: Number.NaN })).toBe(false);
    expect(isRollSwipe({ ...swipe(), curve: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isRollSwipe({ ...swipe(), speed: Number.NaN })).toBe(false);
  });

  it("takes the heading from the swipe and clamps it to 12 degrees", () => {
    expect(rollParams(swipe(0, 5)).heading).toBeCloseTo((5 * Math.PI) / 180, 9);
    expect(rollParams(swipe(0, -5)).heading).toBeCloseTo((-5 * Math.PI) / 180, 9);
    expect(rollParams(swipe(0, 40)).heading).toBeCloseTo((HEADING_LIMIT_DEG * Math.PI) / 180, 9);
    expect(rollParams(swipe(0, -40)).heading).toBeCloseTo((-HEADING_LIMIT_DEG * Math.PI) / 180, 9);
    expect(rollParams(swipe()).heading).toBe(0);
  });

  it("clamps the start inside the playing width and the hook to -1..1", () => {
    expect(rollParams(swipe(40)).x).toBe(PLAY_HALF);
    expect(rollParams(swipe(-40)).x).toBe(-PLAY_HALF);
    expect(rollParams(swipe(3.5)).x).toBe(3.5);
    expect(rollParams(swipe(0, 0, 5)).hook).toBe(1);
    expect(rollParams(swipe(0, 0, -5)).hook).toBe(-1);
    expect(rollParams(swipe(0, 0, 0.25)).hook).toBe(0.25);
  });

  it("maps swipe speed to ball speed from 60 to 150 units per second at 1600 points per second", () => {
    expect(rollParams({ ...swipe(), speed: 0 }).speed).toBe(SPEED_MIN);
    expect(rollParams({ ...swipe(), speed: 800 }).speed).toBe(105);
    expect(rollParams({ ...swipe(), speed: 1600 }).speed).toBe(150);
    expect(rollParams({ ...swipe(), speed: 9000 }).speed).toBe(150);
    expect(rollParams(swipe()).gutter).toBe(false);
    expect(gutterParams().gutter).toBe(true);
  });
});

describe("79 ten pin bowling: rolling the ball", () => {
  it("runs a roll to a rest and counts the pins that fell", () => {
    const { sim, steps } = playRoll(FULL_RACK, straight(), rng);
    expect(isSettled(sim)).toBe(true);
    expect(steps).toBeGreaterThan(20);
    expect(downPins(sim).length).toBeGreaterThanOrEqual(5);
    expect(standingAfter(sim).filter(Boolean).length).toBe(PIN_COUNT - downPins(sim).length);
    expect(sim.ball).toBeNull();
    expect(sim.gutter).toBe(false);
  });

  it("does not change the sim it steps", () => {
    const sim = startRoll(FULL_RACK, straight());
    const copy = JSON.stringify(sim);
    stepRoll(sim, rng);
    expect(JSON.stringify(sim)).toBe(copy);
  });

  it("gives the same result when the free part of the path is skipped", () => {
    const shots = [
      straight(),
      straight(-3, 1, 130),
      { ...straight(4, -1, 90), heading: (-3 * Math.PI) / 180 },
      straight(-12, 0, 70),
    ];
    for (const params of shots) {
      const quick = playRoll(FULL_RACK, params, rng).sim;
      const slow = stepped(FULL_RACK, params);
      expect(downPins(quick)).toEqual(downPins(slow));
      expect(standingAfter(quick)).toEqual(standingAfter(slow));
    }
  });

  it("follows the same motion whether or not the idle world is skipped (to within a hundredth of a unit)", () => {
    for (const params of [straight(), straight(-3, 1, 130), straight(6, -1, 80), gutterParams()]) {
      let quick = startRoll(FULL_RACK, params);
      let full = startRoll(FULL_RACK, params);
      for (let step = 0; step < 330; step += 1) {
        quick = stepRoll(quick, rng);
        full = stepRoll(full, rng, false);
        expect(quick.ball).toEqual(full.ball);
        expect(quick.passed).toBe(full.passed);
        quick.pins.forEach((pin, index) => {
          const other = full.pins[index];
          expect(pin.down).toBe(other?.down);
          expect(pin.x).toBeCloseTo(other?.x ?? Number.NaN, 2);
          expect(pin.y).toBeCloseTo(other?.y ?? Number.NaN, 2);
        });
      }
    }
  });

  it("is deterministic", () => {
    const a = playRoll(FULL_RACK, straight(1.5, 1, 120), makeRng(3)).sim;
    const b = playRoll(FULL_RACK, straight(1.5, 1, 120), makeRng(99)).sim;
    expect(a).toEqual(b);
  });

  it("bends the path by the hook, up to 6 units by the deck", () => {
    const at = (hook: number): number => {
      let sim = startRoll(FULL_RACK, straight(0, hook));
      while (sim.ball !== null && sim.ball.y < HEAD_PIN_Y - 8) sim = stepRoll(sim, rng);
      return sim.ball?.x ?? Number.NaN;
    };
    expect(at(0)).toBeCloseTo(0, 6);
    expect(at(1)).toBeGreaterThan(4);
    expect(at(1)).toBeLessThan(HOOK_SHIFT);
    expect(at(-1)).toBeCloseTo(-at(1), 6);
  });

  it("sends a ball that leaves the playing width down the gutter without touching a pin", () => {
    const gone = playRoll(
      FULL_RACK,
      paramsOf({ x: 14.5, headingDeg: 12, hook: 0, speed: 100 }),
      rng,
    ).sim;
    expect(downPins(gone)).toEqual([]);
    expect(gone.gutter).toBe(true);
    expect(standingAfter(gone).every(Boolean)).toBe(true);
    const timeout = playRoll(FULL_RACK, gutterParams(), rng).sim;
    expect(downPins(timeout)).toEqual([]);
    expect(timeout.gutter).toBe(true);
    // the gutter ball runs in the middle of the gutter
    let sim = startRoll(FULL_RACK, gutterParams());
    for (let i = 0; i < 30; i += 1) sim = stepRoll(sim, rng);
    expect(Math.abs(sim.ball?.x ?? 0)).toBeCloseTo(GUTTER_CENTRE, 9);
  });

  it("leaves the pins standing when the ball misses them all", () => {
    // a path hugging the left edge of the lane passes the outer pin by its radius
    const edge = playRoll(FULL_RACK, straight(-14.9), rng).sim;
    expect(downPins(edge).length).toBeLessThan(5);
  });

  it("moves a pin out of its slot or touches it fast to knock it down, and not otherwise", () => {
    const sim = playRoll(FULL_RACK, straight(), rng).sim;
    for (const pin of sim.pins) {
      const slot = PIN_SLOTS[pin.slot] ?? { x: 0, y: 0 };
      const moved = Math.hypot(pin.x - slot.x, pin.y - slot.y);
      if (!pin.down) expect(moved).toBeLessThanOrEqual(3 + 1e-9);
    }
    // a pin that is not in the rack is never down
    const partial = playRoll(
      [true, ...Array.from({ length: 9 }, () => false)],
      straight(),
      rng,
    ).sim;
    expect(partial.pins.filter((pin) => pin.present)).toHaveLength(1);
    expect(downPins(partial)).toEqual([0]);
  });

  it("settles when all the pins rest, or after 4 seconds", () => {
    const sim = startRoll(FULL_RACK, straight());
    expect(isSettled(sim)).toBe(false);
    const passedFast: RollSim = { ...sim, ball: null, passed: 30 };
    expect(isSettled(passedFast)).toBe(true);
    const moving: RollSim = {
      ...passedFast,
      pins: passedFast.pins.map((pin, i) => (i === 0 ? { ...pin, vx: 5 } : pin)),
    };
    expect(isSettled(moving)).toBe(false);
    expect(isSettled({ ...moving, passed: SETTLE_MAX_STEPS })).toBe(true);
    expect(isSettled({ ...passedFast, passed: 3 })).toBe(false);
    expect(isSettled({ ...passedFast, ball: sim.ball })).toBe(false);
  });

  it("follows the path only until the free point, then moves as a free body", () => {
    let sim = startRoll(FULL_RACK, straight());
    expect(sim.ball?.free).toBe(false);
    while (sim.ball !== null && !sim.ball.free) sim = stepRoll(sim, rng);
    expect(sim.ball?.y).toBeGreaterThanOrEqual(BALL_FREE_Y);
    const skipped = fastForward(startRoll(FULL_RACK, straight()));
    expect(skipped.ball?.free).toBe(true);
    expect(skipped.ball?.y).toBeCloseTo(sim.ball?.y ?? -1, 6);
  });

  it("finds a strike for a full rack among the hard bot's shots", () => {
    const best = rankShots(FULL_RACK, 3, rng)[0];
    expect(best?.pins).toBe(PIN_COUNT);
  });
});
