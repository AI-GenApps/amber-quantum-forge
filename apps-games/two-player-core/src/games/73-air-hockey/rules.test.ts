import { describe, expect, it } from "vitest";
import {
  HALF,
  HEIGHT,
  MOUTH_LEFT,
  MOUTH_RIGHT,
  PADDLE_RADIUS,
  PADDLE_SPEED,
  PUCK_MAX_SPEED,
  STALL_TICKS,
  WIDTH,
} from "./constants";
import { core as airHockeyCore, meta as airHockeyMeta, clampPaddle } from "./index";
import { freshState, input, makeRng, resting, step, withPuck } from "./test-helpers";

const core = airHockeyCore;

describe("73 Air Hockey setup", () => {
  it("describes itself", () => {
    expect(core.id).toBe(`${airHockeyMeta.id}-${airHockeyMeta.slug}`);
    expect(airHockeyMeta).toMatchObject({ arch: "RP", minTouchPoints: 2, hasBot: true });
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
    expect(core.bot).toBeDefined();
    expect(core.step).toBeDefined();
  });

  it("rests the puck on the centre line on the serving seat's side", () => {
    const one = freshState(1, "p1");
    expect(one.puck.x).toBe(WIDTH / 2);
    expect(one.puck.y).toBeGreaterThan(HALF);
    expect(one.puck.vx).toBe(0);
    expect(one.puck.vy).toBe(0);
    expect(one.serve).toBe("p1");
    const two = freshState(1, "p2");
    expect(two.puck.y).toBeLessThan(HALF);
    expect(two.serve).toBe("p2");
  });

  it("places each paddle in its own half and lets both seats act at once", () => {
    const state = freshState();
    expect(state.paddles.p1.y).toBeGreaterThan(HALF);
    expect(state.paddles.p2.y).toBeLessThan(HALF);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
  });
});

describe("73 Air Hockey paddles", () => {
  it("clamps targets to the seat's half and the walls", () => {
    expect(clampPaddle("p1", { x: -50, y: 0 })).toEqual({
      x: PADDLE_RADIUS,
      y: HALF + PADDLE_RADIUS,
    });
    expect(clampPaddle("p1", { x: 500, y: 900 })).toEqual({
      x: WIDTH - PADDLE_RADIUS,
      y: HEIGHT - PADDLE_RADIUS,
    });
    expect(clampPaddle("p2", { x: 50, y: 190 })).toEqual({ x: 50, y: HALF - PADDLE_RADIUS });
    expect(clampPaddle("p2", { x: 50, y: -9 })).toEqual({ x: 50, y: PADDLE_RADIUS });
  });

  it("turns a seat's own-frame target into the world frame", () => {
    const state = input(freshState(), "p2", { type: "move", x: 20, y: 150 });
    // Seat 2's own frame is turned half a turn: own (20, 150) is world (80, 40).
    expect(state.paddles.p2).toMatchObject({ tx: 80, ty: 40, held: true });
    const one = input(freshState(), "p1", { type: "move", x: 20, y: 150 });
    expect(one.paddles.p1).toMatchObject({ tx: 20, ty: 150, held: true });
  });

  it("never lets a target cross the centre line", () => {
    const state = input(freshState(), "p1", { type: "move", x: 50, y: 0 });
    expect(state.paddles.p1.ty).toBe(HALF + PADDLE_RADIUS);
    const top = input(freshState(), "p2", { type: "move", x: 50, y: 0 });
    expect(top.paddles.p2.ty).toBe(HALF - PADDLE_RADIUS);
  });

  it("moves no faster than the speed cap", () => {
    let state = input(freshState(), "p1", { type: "move", x: 95, y: 110 });
    const rng = makeRng(1);
    const cap = PADDLE_SPEED / 60 + 1e-6;
    for (let i = 0; i < 120; i += 1) {
      const before = state.paddles.p1;
      state = core.step?.(state, { rng }) ?? state;
      expect(
        Math.hypot(state.paddles.p1.x - before.x, state.paddles.p1.y - before.y),
      ).toBeLessThanOrEqual(cap);
    }
    expect(state.paddles.p1.x).toBeCloseTo(92.5, 3);
    expect(state.paddles.p1.y).toBeCloseTo(110, 3);
  });

  it("stops where it is when the finger lifts", () => {
    let state = input(freshState(), "p1", { type: "move", x: 90, y: 170 });
    state = step(state, 3);
    const moving = state.paddles.p1.x;
    state = input(state, "p1", { type: "release" });
    expect(state.paddles.p1.held).toBe(false);
    state = step(state, 20);
    expect(state.paddles.p1.x).toBe(moving);
  });

  it("does not change the state it was given", () => {
    const state = freshState();
    const frozen = JSON.stringify(state);
    input(state, "p1", { type: "move", x: 10, y: 120 });
    step(state, 5);
    expect(JSON.stringify(state)).toBe(frozen);
  });
});

describe("73 Air Hockey illegal input", () => {
  const state = freshState();
  const bad: [string, unknown][] = [
    ["a missing action", undefined],
    ["an unknown type", { type: "teleport", x: 1, y: 1 }],
    ["a move without numbers", { type: "move" }],
    ["a move with NaN", { type: "move", x: Number.NaN, y: 100 }],
    ["a move with infinity", { type: "move", x: 50, y: Number.POSITIVE_INFINITY }],
    ["text coordinates", { type: "move", x: "5", y: 100 }],
  ];
  it.each(bad)("refuses %s", (_name, action) => {
    expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(() => core.apply(state, "p1", action as never, { rng: makeRng(1) })).toThrow(
      "73-air-hockey: p1 sent an input the rules refuse",
    );
  });

  it("accepts a release and a move from either seat", () => {
    for (const seat of ["p1", "p2"] as const) {
      expect(core.isLegal(state, seat, { type: "release" })).toBe(true);
      expect(core.isLegal(state, seat, { type: "move", x: 10, y: 20 })).toBe(true);
    }
  });

  it("refuses everything once a goal is scored", () => {
    const scored = { ...state, scorer: "p1" as const };
    expect(core.isLegal(scored, "p2", { type: "release" })).toBe(false);
    expect(core.actor(scored)).toBeNull();
  });
});

describe("73 Air Hockey puck physics", () => {
  it("bounces off the side wall and keeps most of its speed", () => {
    let state = withPuck(freshState(), { x: 90, y: 80, vx: 150, vy: 0 });
    const events = new Set<string>();
    for (let i = 0; i < 30; i += 1) {
      state = step(state, 1);
      for (const event of state.events) events.add(event);
    }
    expect(events.has("wall")).toBe(true);
    expect(state.puck.vx).toBeLessThan(0);
    expect(Math.abs(state.puck.vx)).toBeGreaterThan(120);
  });

  it("bounces off the end wall beside the goal mouth", () => {
    let state = withPuck(freshState(), { x: 15, y: 20, vx: 0, vy: -120 });
    state = step(state, 40);
    expect(state.scorer).toBeNull();
    expect(state.puck.vy).toBeGreaterThan(0);
    expect(state.puck.y).toBeGreaterThan(0);
  });

  it("slows a free puck a little each step", () => {
    const start = withPuck(freshState(), { x: 50, y: 60, vx: 0, vy: 100 });
    const after = step(start, 1);
    expect(after.puck.vy).toBeLessThan(100);
    expect(after.puck.vy).toBeGreaterThan(99);
  });

  it("never exceeds the speed cap, even after a hard hit", () => {
    let state = withPuck(freshState(), resting(50, 120));
    state = input(state, "p1", { type: "move", x: 50, y: 118 });
    state = withPuck(
      { ...state, paddles: { ...state.paddles, p1: { ...state.paddles.p1, x: 50, y: 135 } } },
      resting(50, 124),
    );
    state = input(state, "p1", { type: "move", x: 50, y: 100 });
    let fastest = 0;
    for (let i = 0; i < 40; i += 1) {
      state = step(state, 1);
      fastest = Math.max(fastest, Math.hypot(state.puck.vx, state.puck.vy));
    }
    expect(fastest).toBeGreaterThan(50);
    expect(fastest).toBeLessThanOrEqual(PUCK_MAX_SPEED * 1.05);
  });

  it("is hit by a paddle, which records the touch", () => {
    let state = withPuck(freshState(), resting(50, 120));
    state = {
      ...state,
      paddles: { ...state.paddles, p1: { ...state.paddles.p1, x: 50, y: 136 } },
    };
    state = input(state, "p1", { type: "move", x: 50, y: 100 });
    for (let i = 0; i < 20 && !state.events.includes("paddle"); i += 1) state = step(state, 1);
    expect(state.events).toContain("paddle");
    expect(state.lastTouch).toBe("p1");
    expect(state.puck.vy).toBeLessThan(-20);
  });
});

describe("73 Air Hockey goals", () => {
  it("scores for seat 1 when the puck crosses the top goal line inside the mouth", () => {
    let state = withPuck(freshState(), { x: 50, y: 14, vx: 0, vy: -200 });
    state = step(state, 30);
    expect(state.scorer).toBe("p1");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
  });

  it("scores for seat 2 at the bottom", () => {
    let state = withPuck(freshState(), { x: 55, y: HEIGHT - 14, vx: 0, vy: 200 });
    state = step(state, 30);
    expect(state.scorer).toBe("p2");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("reports the goal once and then freezes the puck", () => {
    let state = withPuck(freshState(), { x: 50, y: 14, vx: 0, vy: -250 });
    let goalEvents = 0;
    for (let i = 0; i < 40; i += 1) {
      state = step(state, 1);
      if (state.events.includes("goal")) goalEvents += 1;
    }
    expect(goalEvents).toBe(1);
    const frozen = state.puck;
    expect(step(state, 10).puck).toEqual(frozen);
    expect(step(state, 10).tick).toBe(state.tick + 10);
  });

  it("does not score when the puck needs the whole body across the line", () => {
    const state = step(withPuck(freshState(), { x: 50, y: 6, vx: 0, vy: -30 }), 12);
    expect(state.puck.y).toBeLessThan(3);
    expect(state.scorer).toBeNull();
  });

  it("does not score through the post beside the mouth", () => {
    const state = step(withPuck(freshState(), { x: MOUTH_LEFT - 6, y: 14, vx: 0, vy: -200 }), 30);
    expect(state.scorer).toBeNull();
    const right = step(
      withPuck(freshState(), { x: MOUTH_RIGHT + 6, y: HEIGHT - 14, vx: 0, vy: 200 }),
      30,
    );
    expect(right.scorer).toBeNull();
  });
});

describe("73 Air Hockey stall breaker", () => {
  it("re-serves a puck that lay 7 seconds in a half its seat never touched", () => {
    let state = withPuck(freshState(), resting(30, 150));
    state = { ...state, idle: { p1: STALL_TICKS - 2, p2: 0 } };
    state = step(state, 1);
    expect(state.events).not.toContain("reserve");
    state = step(state, 1);
    expect(state.events).toContain("reserve");
    expect(state.puck.x).toBe(WIDTH / 2);
    expect(state.puck.y).toBeGreaterThan(HALF);
    expect(state.puck.vy).toBeGreaterThan(0);
    expect(state.idle).toEqual({ p1: 0, p2: 0 });
  });

  it("serves gently towards seat 2 when the puck lay in its half", () => {
    let state = withPuck(freshState(), resting(30, 40));
    state = { ...state, idle: { p1: 0, p2: STALL_TICKS - 1 } };
    state = step(state, 1);
    expect(state.events).toContain("reserve");
    expect(state.puck.y).toBeLessThan(HALF);
    expect(state.puck.vy).toBeLessThan(0);
  });

  it("counts steps while the puck rests and clears when it changes halves", () => {
    let state = withPuck(freshState(), resting(30, 150));
    state = step(state, 10);
    expect(state.idle).toEqual({ p1: 10, p2: 0 });
    state = withPuck(state, resting(30, 40));
    state = step(state, 1);
    expect(state.idle).toEqual({ p1: 0, p2: 1 });
  });

  it("starts the count again when the seat's paddle touches the puck", () => {
    let state = withPuck(freshState(), resting(50, 125));
    state = { ...state, idle: { p1: 100, p2: 0 } };
    state = { ...state, paddles: { ...state.paddles, p1: { ...state.paddles.p1, x: 50, y: 138 } } };
    state = input(state, "p1", { type: "move", x: 50, y: 110 });
    let reset = false;
    for (let i = 0; i < 20 && !reset; i += 1) {
      state = step(state, 1);
      reset = state.events.includes("paddle") && state.idle.p1 === 0;
    }
    expect(reset).toBe(true);
  });
});

describe("73 Air Hockey views", () => {
  it("shows each seat the rink in its own frame", () => {
    let state = withPuck(freshState(), { x: 30, y: 60, vx: 10, vy: -40 });
    state = input(state, "p1", { type: "move", x: 20, y: 180 });
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.puck).toEqual({ x: 30, y: 60, vx: 10, vy: -40 });
    expect(two.puck).toEqual({ x: 70, y: HEIGHT - 60, vx: -10, vy: 40 });
    expect(one.own.held).toBe(true);
    expect(two.own.held).toBe(false);
    expect(two.rival.x).toBeCloseTo(WIDTH - one.own.x, 6);
    expect(two.rival.y).toBeCloseTo(HEIGHT - one.own.y, 6);
    expect(one.you).toBe("p1");
    expect(two.you).toBe("p2");
  });

  it("puts every paddle's own half at the bottom of its view", () => {
    const state = freshState();
    expect(core.view(state, "p1").own.y).toBeGreaterThan(HALF);
    expect(core.view(state, "p2").own.y).toBeGreaterThan(HALF);
    expect(core.view(state, "p2").rival.y).toBeLessThan(HALF);
  });
});

describe("73 Air Hockey keeps the puck on the rink", () => {
  it("survives random play from both seats", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const rng = makeRng(seed);
      let state = freshState(seed, seed % 2 ? "p1" : "p2");
      for (let i = 0; i < 2500 && state.scorer === null; i += 1) {
        if (i % 6 === 0) {
          const action = rng.chance(0.1)
            ? ({ type: "release" } as const)
            : ({ type: "move", x: rng.float(-10, 110), y: rng.float(0, 200) } as const);
          const seat = rng.chance(0.5) ? "p1" : "p2";
          state = input(state, seat, action);
        }
        state = step(state, 1, seed + i);
        const { x, y } = state.puck;
        expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(WIDTH);
        expect(y).toBeGreaterThan(-12);
        expect(y).toBeLessThan(HEIGHT + 12);
        expect(state.paddles.p1.y).toBeGreaterThanOrEqual(HALF + PADDLE_RADIUS - 1e-6);
        expect(state.paddles.p2.y).toBeLessThanOrEqual(HALF - PADDLE_RADIUS + 1e-6);
      }
    }
  });
});

describe("73 Air Hockey determinism", () => {
  const play = (seed: number): string => {
    let state = freshState(seed);
    for (let i = 0; i < 600; i += 1) {
      if (i % 20 === 0) {
        state = input(state, "p1", { type: "move", x: (i * 7) % 100, y: 100 + ((i * 3) % 80) });
        state = input(state, "p2", { type: "move", x: (i * 11) % 100, y: 100 + ((i * 5) % 80) });
      }
      state = step(state, 1, 9);
    }
    return JSON.stringify(state);
  };

  it("gives the same state for the same seed and inputs", () => {
    expect(play(4)).toBe(play(4));
  });

  it("does not depend on the rng at all, since the physics draws nothing", () => {
    const state = freshState(3);
    expect(step(state, 50, 1)).toEqual(step(state, 50, 2));
  });
});
