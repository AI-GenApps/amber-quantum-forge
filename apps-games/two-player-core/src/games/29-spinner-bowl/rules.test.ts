import { describe, expect, it } from "vitest";
import { turn } from "./frame";
import { fresh, makeRng, place, send, settle, steer, wait } from "./helpers.testkit";
import {
  BOWL_RADIUS,
  core,
  GUARD_TICKS,
  MIN_RADIUS,
  metadata,
  SPEED_CAP,
  SPINNER_RADIUS,
  SQUEEZE_START,
  SQUEEZE_TICKS,
} from "./index";
import { bump, radiusAt, steerStep } from "./physics";
import { scoreOf } from "./rules";

describe("29 spinner bowl: metadata and setup", () => {
  it("describes the game and its match rules", () => {
    expect(metadata).toMatchObject({ id: 29, slug: "spinner-bowl", arch: "RP", hasBot: true });
    expect(core.id).toBe("29-spinner-bowl");
    expect(core.kind).toBe("realtime");
    expect(core.match).toMatchObject({ pointsToWin: 4, maxRounds: 7 });
  });

  it("starts both spinners at rest on opposite sides of the bowl centre", () => {
    const state = fresh();
    expect(state.spinners.p1).toMatchObject({ x: 0, y: -30, vx: 0, vy: 0 });
    expect(state.spinners.p2).toMatchObject({ x: 0, y: 30, vx: 0, vy: 0 });
    expect(state.radius).toBe(BOWL_RADIUS);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
  });

  it("starts identically whatever the seed and the first seat", () => {
    expect(fresh(1)).toEqual(fresh(99));
  });

  it("shows the rim distance of both spinners as the standing", () => {
    expect(core.score?.(fresh())).toEqual({ p1: 40, p2: 40 });
  });
});

describe("29 spinner bowl: steering", () => {
  it("accelerates along the stick up to the speed cap", () => {
    let state = steer(fresh(), "p1", 0, 1);
    state = wait(state, 10);
    expect(state.spinners.p1.vy).toBeGreaterThan(20);
    state = place(wait(state, 60), { y: 0, x: 0 });
    expect(Math.hypot(state.spinners.p1.vx, state.spinners.p1.vy)).toBeLessThanOrEqual(
      SPEED_CAP + 1e-9,
    );
  });

  it("clamps a diagonal stick to length 1", () => {
    const state = steer(fresh(), "p1", 1, 1);
    expect(Math.hypot(state.spinners.p1.stick.x, state.spinners.p1.stick.y)).toBeCloseTo(1, 9);
  });

  it("reads the top seat's stick in its own frame: its up goes toward the rival", () => {
    const state = wait(steer(fresh(), "p2", 0, 1), 15);
    expect(state.spinners.p2.vy).toBeLessThan(-10);
    const sideways = wait(steer(fresh(), "p2", 1, 0), 15);
    expect(sideways.spinners.p2.vx).toBeLessThan(-10);
  });

  it("glides to a stop under friction once the stick is released", () => {
    let state = wait(steer(fresh(), "p1", 1, 0), 30);
    const speed = state.spinners.p1.vx;
    state = wait(send(state, "p1", { type: "release", seat: "p1" }), 20);
    expect(state.spinners.p1.stick).toEqual({ x: 0, y: 0 });
    expect(state.spinners.p1.vx).toBeLessThan(speed);
    state = wait(state, 600);
    expect(Math.hypot(state.spinners.p1.vx, state.spinners.p1.vy)).toBeLessThan(1);
  });

  it("drifts a stopped spinner back toward the centre (the bowl slope)", () => {
    const state = wait(place(fresh(), { x: 50, y: 0 }, { x: -50, y: 0 }), 60);
    expect(state.spinners.p1.x).toBeLessThan(50);
    expect(state.spinners.p1.vx).toBeLessThan(0);
  });

  it("does not change the state it is given", () => {
    const before = fresh();
    const copy = JSON.stringify(before);
    steer(before, "p1", 1, 0);
    wait(before, 5);
    expect(JSON.stringify(before)).toBe(copy);
  });
});

describe("29 spinner bowl: bumps", () => {
  it("bounces two spinners that run into each other and keeps momentum", () => {
    const a = { x: -6, y: 0, vx: 40, vy: 0, stick: { x: 0, y: 0 } };
    const b = { x: 6, y: 0, vx: -10, vy: 0, stick: { x: 0, y: 0 } };
    const { a: after, b: other, hit } = bump(a, b);
    expect(hit).toBe(true);
    expect(after.vx + other.vx).toBeCloseTo(30, 9);
    expect(other.vx).toBeGreaterThan(after.vx);
    expect(other.x - after.x).toBeCloseTo(SPINNER_RADIUS * 2, 9);
  });

  it("moves the rival more when it hits harder", () => {
    const hard = bump(
      { x: -6, y: 0, vx: 60, vy: 0, stick: { x: 0, y: 0 } },
      { x: 6, y: 0, vx: 0, vy: 0, stick: { x: 0, y: 0 } },
    );
    const soft = bump(
      { x: -6, y: 0, vx: 10, vy: 0, stick: { x: 0, y: 0 } },
      { x: 6, y: 0, vx: 0, vy: 0, stick: { x: 0, y: 0 } },
    );
    expect(hard.b.vx).toBeGreaterThan(soft.b.vx);
  });

  it("ignores spinners apart and spinners already moving apart", () => {
    const rest = { vx: 0, vy: 0, stick: { x: 0, y: 0 } };
    expect(bump({ ...rest, x: 0, y: 0 }, { ...rest, x: 30, y: 0 }).hit).toBe(false);
    const apart = bump({ ...rest, x: 0, y: 0, vx: -5 }, { ...rest, x: 10, y: 0, vx: 5 });
    expect(apart.hit).toBe(true);
    expect(apart.a.vx).toBe(-5);
  });

  it("copes with two spinners on exactly the same point", () => {
    const rest = { x: 3, y: 3, vx: 0, vy: 0, stick: { x: 0, y: 0 } };
    const { a, b } = bump(rest, rest);
    expect(Number.isFinite(a.x) && Number.isFinite(b.x)).toBe(true);
    expect(b.x - a.x).toBeCloseTo(SPINNER_RADIUS * 2, 9);
  });

  it("reports a bump event on the step it happens", () => {
    let state = place(fresh(), { x: -6, y: 0, vx: 30 }, { x: 6, y: 0, vx: 0 });
    state = wait(state, 1);
    expect(core.view(state, "p1").events).toContain("bump");
    expect(core.view(wait(state, 1), "p1").events).not.toContain("bump");
  });
});

describe("29 spinner bowl: falling and winning", () => {
  it("gives the round to the seat that stays when the rival leaves the bowl", () => {
    const state = settle(place(fresh(), { x: 0, y: 0 }, { x: 69.5, y: 0, vx: 30 }));
    expect(state.fallen).toEqual({ p1: false, p2: true });
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(core.view(state, "p1").events).toContain("fall");
  });

  it("gives the round to seat 2 when seat 1 falls", () => {
    const state = settle(place(fresh(), { x: 0, y: -69.5, vy: -30 }, { x: 0, y: 0 }));
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("replays the round with no point when both fall on the same step", () => {
    const state = settle(place(fresh(), { x: 69.9, y: 0, vx: 30 }, { x: -69.9, y: 0, vx: -30 }));
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("stops moving once the round is decided", () => {
    const decided = settle(place(fresh(), { x: 0, y: 0 }, { x: 69.5, y: 0, vx: 30 }));
    const later = wait(decided, 30);
    expect(later.spinners).toEqual(decided.spinners);
    expect(later.events).toEqual([]);
    expect(later.tick).toBe(decided.tick + 30);
  });

  it("shrinks the bowl after 12 s, and a spinner at 50 units falls once it is below 50", () => {
    expect(radiusAt(0)).toBe(BOWL_RADIUS);
    expect(radiusAt(SQUEEZE_START)).toBe(BOWL_RADIUS);
    expect(radiusAt(SQUEEZE_START + SQUEEZE_TICKS / 2)).toBeCloseTo(57.5, 9);
    expect(radiusAt(SQUEEZE_START + SQUEEZE_TICKS)).toBe(MIN_RADIUS);
    expect(radiusAt(10 * GUARD_TICKS)).toBe(MIN_RADIUS);
    const squeezed = { ...fresh(), tick: SQUEEZE_START + SQUEEZE_TICKS - 1 };
    const state = wait(place(squeezed, { x: 0, y: 0 }, { x: 46, y: 0 }), 1);
    expect(state.radius).toBe(MIN_RADIUS);
    expect(state.winner).toBe("p1");
  });

  it("ends a stalled round at the guard: the spinner nearer the rim loses", () => {
    const late = { ...fresh(), tick: GUARD_TICKS - 1 };
    const decided = wait(place(late, { x: 0, y: 5 }, { x: 0, y: 20 }), 1);
    expect(core.outcome(decided)).toEqual({ winner: "p1" });
    const other = wait(place(late, { x: 0, y: 20 }, { x: 0, y: 5 }), 1);
    expect(core.outcome(other)).toEqual({ winner: "p2" });
  });

  it("calls the guard a drawn replay when both are equally near the rim", () => {
    const late = { ...fresh(), tick: GUARD_TICKS - 1 };
    const state = wait(place(late, { x: 0, y: 10 }, { x: 0, y: -10 }), 1);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("shows a fallen spinner's rim distance as 0", () => {
    const state = settle(place(fresh(), { x: 0, y: 0 }, { x: 69.5, y: 0, vx: 30 }));
    expect(scoreOf(state).p2).toBe(0);
  });
});

describe("29 spinner bowl: illegal inputs", () => {
  const state = fresh();
  it.each([
    ["a stick component above 1", { type: "steer", seat: "p1", x: 1.5, y: 0 }],
    ["a NaN stick", { type: "steer", seat: "p1", x: Number.NaN, y: 0 }],
    ["an infinite stick", { type: "steer", seat: "p1", x: 0, y: Number.POSITIVE_INFINITY }],
    ["a text stick", { type: "steer", seat: "p1", x: "1", y: 0 }],
    ["another seat's input", { type: "steer", seat: "p2", x: 0, y: 0 }],
    ["an unknown type", { type: "dash", seat: "p1" }],
    ["no action", null],
  ])("refuses %s", (_name, action) => {
    expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(() => send(state, "p1", action as never)).toThrow(/29-spinner-bowl: p1/);
  });

  it("refuses an unknown seat and anything once the round is decided", () => {
    expect(core.isLegal(state, "p3" as never, { type: "release", seat: "p3" } as never)).toBe(
      false,
    );
    const decided = settle(place(state, { x: 0, y: 0 }, { x: 69.5, y: 0, vx: 30 }));
    expect(core.isLegal(decided, "p1", { type: "release", seat: "p1" })).toBe(false);
  });

  it("accepts sticks at the edge of the range and a release", () => {
    expect(core.isLegal(state, "p2", { type: "steer", seat: "p2", x: -1, y: 1 })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "release", seat: "p2" })).toBe(true);
  });
});

describe("29 spinner bowl: views and determinism", () => {
  it("shows each seat its own spinner at the bottom, the rival at the top", () => {
    const state = place(fresh(), { x: 10, y: -20, vx: 3, vy: 4 }, { x: -5, y: 25, vx: -1, vy: 2 });
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.own).toMatchObject({ x: 10, y: -20, vx: 3, vy: 4 });
    expect(one.rival).toMatchObject({ x: -5, y: 25 });
    expect(two.own).toMatchObject({ x: 5, y: -25, vx: 1, vy: -2 });
    expect(two.rival).toMatchObject({ x: -10, y: 20 });
    expect(two.you).toBe("p2");
  });

  it("turns positions by a half turn between the seats", () => {
    expect(turn("p2", { x: 3, y: -4 })).toEqual({ x: -3, y: 4 });
    expect(turn("p1", { x: 3, y: -4 })).toEqual({ x: 3, y: -4 });
  });

  it("gives the same match for the same inputs at the same steps", () => {
    const play = () => {
      let state = fresh(4);
      for (let i = 0; i < 300 && state.winner === null; i += 1) {
        if (i % 20 === 0) state = steer(state, "p1", Math.sin(i), Math.cos(i));
        if (i % 30 === 0 && state.winner === null)
          state = steer(state, "p2", Math.cos(i), Math.sin(i));
        state = wait(state, 1);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });

  it("steerStep never exceeds the speed cap, even from a fast start", () => {
    const fast = { x: 0, y: 0, vx: 500, vy: 0, stick: { x: 0, y: 0 } };
    expect(Math.hypot(steerStep(fast, { x: 1, y: 0 }).vx, 0)).toBeLessThanOrEqual(SPEED_CAP + 1e-9);
  });

  it("is built from a seeded rng that the core never touches", () => {
    const rng = makeRng(1);
    const before = rng.state();
    core.step?.(fresh(), { rng });
    expect(rng.state()).toEqual(before);
  });
});
