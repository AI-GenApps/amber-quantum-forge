import { describe, expect, it } from "vitest";
import { CHARGE_MAX, MAX_FRIENDLY_UNITS } from "../src/constants";
import { gateOffset, gateSpan } from "../src/gates";
import { addGlim, emptyBattle, gateAt, makeLevel, run } from "./helpers";

const withGate = (over: Parameters<typeof gateAt>[0], loadout = {}) =>
  emptyBattle(makeLevel({ gates: [gateAt(over)] }), loadout);

/** A glim one tick below the gate line, so the next tick crosses it. */
const cross = (b: ReturnType<typeof emptyBattle>, x = 500, tint = 0): void =>
  addGlim(b, x, 1002, tint);

describe("multiply gates", () => {
  it("x3 turns one glim into three, clones beside it", () => {
    const b = withGate({ kind: 0, n: 3 });
    cross(b);
    run(b, 1);
    expect(b.gx.length).toBe(3);
    expect(b.gx.map((x) => x / 256).sort((a, c) => a - c)).toEqual([494, 500, 506]);
    expect(b.ghp.every((hp) => hp === 10)).toBe(true);
  });

  it("each glim crosses a gate at most once", () => {
    const b = withGate({ kind: 0, n: 2 });
    cross(b);
    run(b, 40);
    expect(b.gx.length).toBe(2);
  });

  it("x2 doubles a stream of N glims and x4 quadruples it", () => {
    for (const [k, n] of [
      [2, 7],
      [4, 5],
    ] as const) {
      const b = withGate({ kind: 0, n: k });
      for (let i = 0; i < n; i += 1) cross(b, 400 + i * 10);
      run(b, 1);
      expect(b.gx.length).toBe(n * k);
    }
  });

  it("only affects glims inside the gate's x range", () => {
    const b = withGate({ kind: 0, n: 2, x0: 300, x1: 700 });
    cross(b, 200);
    cross(b, 800);
    run(b, 1);
    expect(b.gx.length).toBe(2);
  });

  it("feeds the charge meter 25 per clone", () => {
    const b = withGate({ kind: 0, n: 3 });
    b.charge = 0;
    cross(b);
    run(b, 1);
    // 2 clones x 25, plus the 50 passive of the tick
    expect(b.charge).toBe(50 + 50);
  });
});

describe("pool gates (+N and -N)", () => {
  it("+N adds a clone for each of the first N glims, then lets the rest through", () => {
    const b = withGate({ kind: 1, n: 2 });
    for (let i = 0; i < 4; i += 1) cross(b, 400 + i * 20);
    run(b, 1);
    expect(b.gx.length).toBe(6);
    expect(b.gpool[0]).toBe(0);
  });

  it("+N refills after 180 ticks without a crossing", () => {
    const b = withGate({ kind: 1, n: 2 });
    cross(b);
    cross(b, 450);
    run(b, 1);
    expect(b.gpool[0]).toBe(0);
    run(b, 179);
    expect(b.gpool[0]).toBe(0);
    run(b, 1);
    expect(b.gpool[0]).toBe(2);
  });

  it("-N is a toll: the first N glims die, the rest pass", () => {
    const b = withGate({ kind: 2, n: 2 });
    for (let i = 0; i < 5; i += 1) cross(b, 400 + i * 20);
    run(b, 1);
    expect(b.gx.length).toBe(3);
    expect(b.gpool[0]).toBe(0);
  });

  it("-N does not refill while glims keep arriving", () => {
    const b = withGate({ kind: 2, n: 1 });
    cross(b);
    run(b, 1);
    for (let i = 0; i < 5; i += 1) {
      run(b, 100);
      cross(b);
      run(b, 1);
    }
    expect(b.gpool[0]).toBe(0);
  });
});

describe("halving, prism and tint", () => {
  it("/2 kills every second matching glim", () => {
    const b = withGate({ kind: 3, n: 0 });
    for (let i = 0; i < 6; i += 1) cross(b, 400 + i * 20);
    run(b, 1);
    expect(b.gx.length).toBe(3);
  });

  it("the prism spreads left and right and never changes the count", () => {
    const b = withGate({ kind: 4, n: 0 });
    for (let i = 0; i < 4; i += 1) cross(b, 400 + i * 20);
    run(b, 1);
    expect(b.gx.length).toBe(4);
    expect(b.gvx.filter((v) => v < 0).length).toBe(2);
    expect(b.gvx.filter((v) => v > 0).length).toBe(2);
  });

  it("a gate of one tint ignores glims of the other tint", () => {
    const b = withGate({ kind: 0, n: 2, tint: 1 });
    cross(b, 450, 0);
    cross(b, 550, 1);
    run(b, 1);
    expect(b.gx.length).toBe(3);
  });

  it("a toll of one tint only taxes that tint", () => {
    const b = withGate({ kind: 2, n: 5, tint: 0 });
    cross(b, 450, 1);
    cross(b, 550, 0);
    run(b, 1);
    expect(b.gx.length).toBe(1);
    expect(b.gt[0]).toBe(1);
  });
});

describe("Overload", () => {
  it("clones the crowd cap refuses become charge instead", () => {
    const b = withGate({ kind: 0, n: 2 });
    for (let i = 0; i < MAX_FRIENDLY_UNITS; i += 1) addGlim(b, 100 + (i % 800), 1500);
    cross(b);
    b.charge = 0;
    run(b, 1);
    expect(b.gx.length).toBe(MAX_FRIENDLY_UNITS + 1 - 0);
    expect(b.charge).toBe(100 + 50);
  });

  it("never lets the meter pass 100000", () => {
    const b = withGate({ kind: 0, n: 4 });
    b.charge = CHARGE_MAX - 10;
    cross(b);
    run(b, 1);
    expect(b.charge).toBe(CHARGE_MAX);
  });
});

describe("moving gates", () => {
  const moving = gateAt({ amp: 100, period: 400, phase: 0, x0: 300, x1: 600 });

  it("follows an integer triangle wave between -amp and +amp", () => {
    expect(gateOffset(moving, 0)).toBe(100);
    expect(gateOffset(moving, 200)).toBe(-100);
    expect(gateOffset(moving, 400)).toBe(100);
    for (let t = 0; t < 800; t += 1) {
      const off = gateOffset(moving, t);
      expect(Number.isInteger(off)).toBe(true);
      expect(Math.abs(off)).toBeLessThanOrEqual(100);
      expect(Math.abs(off - gateOffset(moving, t + 1))).toBeLessThanOrEqual(2);
    }
  });

  it("is static when the amplitude is 0 and respects the phase", () => {
    expect(gateOffset(gateAt({}), 77)).toBe(0);
    expect(gateOffset({ ...moving, phase: 200 }, 0)).toBe(-100);
    expect(gateSpan(moving, 200)).toEqual([200, 500]);
  });

  it("glims only cross where the gate is at that tick", () => {
    const at0 = emptyBattle(makeLevel({ gates: [moving] }));
    addGlim(at0, 650, 1002); // the gate spans 400..700 at tick 0
    run(at0, 1);
    expect(at0.gx.length).toBe(2);
    const at200 = emptyBattle(makeLevel({ gates: [moving] }));
    at200.tick = 199;
    addGlim(at200, 650, 1002); // 200..500 at tick 200: a miss
    run(at200, 1);
    expect(at200.gx.length).toBe(1);
  });
});
