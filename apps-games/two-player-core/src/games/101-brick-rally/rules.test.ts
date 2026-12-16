import { describe, expect, it } from "vitest";
import { keepVertical, paddleExit } from "./field";
import {
  BALL_RADIUS,
  BRICK_LAYOUT,
  clampPaddle,
  brickRallyCore as core,
  GUARD_TICKS,
  MAX_SPEED,
  meta,
  PADDLE_SPEED,
  RAMP_TICKS,
  REBUILD_TICKS,
  RESPAWN_TICKS,
  START_SPEED,
  TARGET_POINTS,
} from "./index";
import { ball, fresh, makeRng, send, wait, withBalls } from "./testkit";
import type { RallyEvent, RallyState } from "./types";

const speedOf = (b: { vx: number; vy: number }): number => Math.hypot(b.vx, b.vy);

/** Steps `count` times and gathers every event raised on the way. */
const watch = (state: RallyState, count: number): { state: RallyState; events: RallyEvent[] } => {
  const events: RallyEvent[] = [];
  let next = state;
  for (let i = 0; i < count; i += 1) {
    next = wait(next, 1);
    events.push(...next.events);
  }
  return { state: next, events };
};

describe("101 Brick Rally setup", () => {
  it("has the catalog metadata and a single scoring match", () => {
    expect(core.id).toBe("101-brick-rally");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(meta).toMatchObject({ id: 101, slug: "brick-rally", arch: "RP", hasBot: true });
    expect(meta.minTouchPoints).toBe(2);
  });

  it("serves one ball toward each seat from the centre lanes within 20 degrees of the vertical", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const state = fresh(seed);
      const [down, up] = state.balls;
      expect(down.vy).toBeGreaterThan(0);
      expect(up.vy).toBeLessThan(0);
      expect(down.toward).toBe("p1");
      expect(up.toward).toBe("p2");
      for (const b of state.balls) {
        expect(b.y).toBe(80);
        expect(speedOf(b)).toBeCloseTo(START_SPEED);
        expect(Math.abs(Math.atan2(b.vx, Math.abs(b.vy)))).toBeLessThanOrEqual(
          (20 * Math.PI) / 180 + 1e-9,
        );
      }
    }
  });

  it("swaps the lanes with the seat that serves first and keeps the serve deterministic", () => {
    expect(fresh(1, "p1").balls[0].x).toBe(36);
    expect(fresh(1, "p2").balls[0].x).toBe(64);
    expect(fresh(3)).toEqual(fresh(3));
  });

  it("builds seven bricks symmetric by a half turn, two of them marked for two hits", () => {
    const { bricks } = fresh();
    expect(bricks).toHaveLength(7);
    expect(bricks.filter((b) => b.hits === 2).map((b) => [b.x, b.y])).toEqual([
      [22, 70],
      [78, 90],
    ]);
    for (const b of BRICK_LAYOUT) {
      expect(
        BRICK_LAYOUT.some((o) => o.x === 100 - b.x && o.y === 160 - b.y && o.hits === b.hits),
      ).toBe(true);
    }
  });

  it("shows seat 2 the court turned half a turn", () => {
    const state = withBalls(fresh(), ball(30, 100, 10, 20));
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.balls[0]).toMatchObject({ x: 30, y: 100, vx: 10, vy: 20, live: true });
    expect(two.balls[0]).toMatchObject({ x: 70, y: 60, vx: -10, vy: -20, live: true });
    expect(two.balls[1]?.live).toBe(false);
    expect(two.bricks.find((b) => b.hits === 2)).toMatchObject({ x: 78, y: 90 });
    expect(two.you).toBe("p2");
    expect(core.view(state, "p1").target).toBe(TARGET_POINTS);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
  });
});

describe("101 Brick Rally paddles", () => {
  it("follows the finger at the speed cap and stops where the finger stopped", () => {
    let state = send(fresh(), "p1", { type: "move", x: 90 });
    state = wait(state, 15);
    expect(state.paddles.p1.x).toBeCloseTo(50 + (PADDLE_SPEED / 60) * 15);
    state = wait(state, 40);
    expect(state.paddles.p1.x).toBe(90);
    expect(core.view(state, "p1").own).toEqual({ x: 90, held: true });
  });

  it("turns seat 2's own x into the world frame", () => {
    const state = wait(send(fresh(), "p2", { type: "move", x: 20 }), 90);
    expect(state.paddles.p2.x).toBe(80);
    expect(core.view(state, "p2").own.x).toBe(20);
    expect(core.view(state, "p1").rival.x).toBe(80);
  });

  it("keeps the paddle inside its range", () => {
    expect(clampPaddle(-5)).toBe(9);
    expect(clampPaddle(200)).toBe(91);
    expect(clampPaddle(40)).toBe(40);
    expect(send(fresh(), "p1", { type: "move", x: 0 }).paddles.p1.tx).toBe(9);
    expect(send(fresh(), "p1", { type: "move", x: 500 }).paddles.p1.tx).toBe(91);
  });

  it("stops following when the finger lifts", () => {
    let state = wait(send(fresh(), "p1", { type: "move", x: 90 }), 5);
    state = send(state, "p1", { type: "release" });
    const x = state.paddles.p1.x;
    expect(wait(state, 30).paddles.p1.x).toBe(x);
    expect(core.view(state, "p1").own.held).toBe(false);
  });

  it("does not change the state it is given", () => {
    const state = fresh();
    const before = JSON.stringify(state);
    send(state, "p1", { type: "move", x: 10 });
    wait(state, 10);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("101 Brick Rally illegal inputs", () => {
  const state = fresh();
  it.each([
    ["not a number", { type: "move", x: Number.NaN }],
    ["infinite", { type: "move", x: Number.POSITIVE_INFINITY }],
    ["unknown type", { type: "smash" }],
    ["missing action", undefined],
  ])("refuses %s", (_name, action) => {
    expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(() => send(state, "p1", action as never)).toThrow(/refuse/);
  });

  it("refuses an unknown seat and input after the match is decided", () => {
    expect(core.isLegal(state, "p3" as never, { type: "release" })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "move", x: 10 })).toBe(true);
    const over = { ...state, winner: "p1" } as RallyState;
    expect(core.isLegal(over, "p1", { type: "release" })).toBe(false);
    expect(core.actor(over)).toBeNull();
  });
});

describe("101 Brick Rally ball physics", () => {
  it("bounces off the side walls", () => {
    const state = withBalls(fresh(), ball(4, 30, -70, 0.001));
    const { state: after } = watch(state, 6);
    expect(after.balls[0].vx).toBeGreaterThan(0);
    expect(after.balls[0].x).toBeGreaterThan(BALL_RADIUS - 0.01);
  });

  it("returns a ball that lands in the middle of the paddle straight up, a little faster", () => {
    let state = withBalls(fresh(), ball(50, 138, 0, 70));
    const { state: after, events } = watch(state, 12);
    state = after;
    expect(events).toContain("paddle");
    expect(state.balls[0].vy).toBeLessThan(0);
    expect(Math.abs(state.balls[0].vx)).toBeLessThan(0.01);
    expect(speedOf(state.balls[0])).toBeCloseTo(START_SPEED * 1.03);
  });

  it("sends the ball out at an angle that follows where it landed, and caps the speed", () => {
    const right = paddleExit({ x: 54.5, vx: 0, vy: 70 }, { seat: "p1", x: 50, y: 150 });
    expect(right.vx).toBeGreaterThan(0);
    expect(right.vy).toBeLessThan(0);
    expect(Math.atan2(right.vx, -right.vy)).toBeCloseTo((0.5 * 55 * Math.PI) / 180);
    const left = paddleExit({ x: 45.5, vx: 0, vy: 70 }, { seat: "p1", x: 50, y: 150 });
    expect(left.vx).toBeCloseTo(-right.vx);
    const cap = paddleExit({ x: 58.5, vx: 0, vy: 70 }, { seat: "p1", x: 50, y: 150 });
    expect(speedOf(cap)).toBeCloseTo(70 * 1.03 * 1.1);
    expect(Math.atan2(cap.vx, -cap.vy)).toBeCloseTo(((8.5 / 9) * 55 * Math.PI) / 180);
    const fast = paddleExit({ x: 50, vx: 0, vy: 109 }, { seat: "p1", x: 50, y: 150 });
    expect(speedOf(fast)).toBe(MAX_SPEED);
    const top = paddleExit({ x: 54.5, vx: 0, vy: -70 }, { seat: "p2", x: 50, y: 10 });
    expect(top.vy).toBeGreaterThan(0);
    expect(top.vx).toBeGreaterThan(0);
  });

  it("returns a ball at the top paddle downward", () => {
    const state = withBalls(fresh(), ball(50, 22, 0, -70));
    const { state: after, events } = watch(state, 12);
    expect(events).toContain("paddle");
    expect(after.balls[0].vy).toBeGreaterThan(0);
  });

  it("breaks a one-hit brick and keeps the ball in play", () => {
    const state = withBalls(fresh(), ball(50, 100, 0, -70));
    const { state: after, events } = watch(state, 25);
    expect(events).toContain("brick");
    expect(after.bricks.filter((b) => b.hits === 0)).toHaveLength(1);
    expect(after.balls[0].vy).toBeGreaterThan(0);
  });

  it("cracks a marked brick on the first hit and breaks it on the second", () => {
    const marked = { x: 78, y: 90 };
    let state = withBalls(fresh(), ball(78, 110, 0, -70));
    const first = watch(state, 20);
    expect(first.events).toContain("crack");
    expect(first.state.bricks.find((b) => b.x === marked.x && b.y === marked.y)?.hits).toBe(1);
    state = withBalls(first.state, ball(78, 110, 0, -70));
    const second = watch(state, 20);
    expect(second.events).toContain("brick");
    expect(second.state.bricks.find((b) => b.x === marked.x && b.y === marked.y)?.hits).toBe(0);
  });

  it("rebuilds the cluster 3 s after the last brick broke", () => {
    let state = withBalls(
      { ...fresh(), bricks: fresh().bricks.map((b) => ({ ...b, hits: 0 })) },
      ball(50, 30, 0, 0.001),
    );
    state = wait(state, 1);
    expect(state.rebuildIn).toBe(REBUILD_TICKS);
    state = wait(state, REBUILD_TICKS - 2);
    expect(state.bricks.every((b) => b.hits === 0)).toBe(true);
    const done = watch(state, 2);
    expect(done.events).toContain("rebuild");
    expect(done.state.bricks).toEqual(fresh().bricks);
    expect(done.state.rebuildIn).toBe(0);
  });

  it("never lets a bounced ball stall flying sideways", () => {
    expect(keepVertical(70, 1)).toEqual({ vx: expect.any(Number), vy: expect.any(Number) });
    const flat = keepVertical(70, 1);
    expect(Math.abs(flat.vy)).toBeCloseTo(0.25 * Math.hypot(70, 1));
    expect(Math.hypot(flat.vx, flat.vy)).toBeCloseTo(Math.hypot(70, 1));
    expect(keepVertical(-70, -0.5).vx).toBeLessThan(0);
    expect(keepVertical(-70, -0.5).vy).toBeLessThan(0);
    expect(keepVertical(10, 70)).toEqual({ vx: 10, vy: 70 });
  });

  it("hits a paddle that slides onto the ball and sends the ball back out", () => {
    let state = withBalls(fresh(), ball(60, 146.5, 0, 20));
    state = send(state, "p1", { type: "move", x: 60 });
    state = wait(state, 8);
    expect(state.balls[0].vy).toBeLessThan(0);
  });

  it("lets a ball behind the paddle pass on to the end line", () => {
    const state = withBalls(fresh(), ball(20, 156, 0, 70));
    const { state: after } = watch(state, 5);
    expect(after.points.p2).toBe(1);
  });
});

describe("101 Brick Rally scoring", () => {
  it("scores for the rival when a ball passes the end line, then serves it again after 1 s", () => {
    let state = withBalls(fresh(), ball(20, 158, 0, 70));
    const miss = watch(state, 3);
    state = miss.state;
    expect(miss.events).toContain("score");
    expect(state.points).toEqual({ p1: 0, p2: 1 });
    expect(state.balls[0].out).toBeGreaterThan(0);
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 1 });
    const served = watch(state, RESPAWN_TICKS);
    expect(served.events).toContain("respawn");
    const b = served.state.balls[0];
    expect(b.out).toBe(0);
    expect(b.vy).toBeGreaterThan(0);
    expect(b.toward).toBe("p1");
    expect([36, 64]).toContain(Math.round(b.x - b.vx / 60));
    expect(speedOf(b)).toBeCloseTo(40, 0);
  });

  it("ramps a served ball from 40 toward 70 units/s over 3 s", () => {
    const served = watch(withBalls(fresh(), ball(20, 158, 0, 70)), RESPAWN_TICKS + 3).state;
    expect(speedOf(served.balls[0])).toBeLessThan(42);
    const later = wait(served, 60).balls[0];
    expect(speedOf(later)).toBeCloseTo(40 + (30 * 62) / RAMP_TICKS, 0);
    expect(speedOf(later)).toBeLessThan(START_SPEED);
  });

  it("scores for seat 1 when a ball passes the top end line", () => {
    const state = withBalls(fresh(), ball(20, 2, 0, -70));
    const after = wait(state, 3);
    expect(after.points).toEqual({ p1: 1, p2: 0 });
    expect(after.balls[0].toward).toBe("p2");
  });

  it("lets the other ball keep flying after a miss", () => {
    const state = withBalls(fresh(), ball(20, 158, 0, 70), ball(50, 40, 0, -30));
    const after = wait(state, 5);
    expect(after.balls[1].y).toBeLessThan(40);
    expect(after.balls[0].out).toBeGreaterThan(0);
  });

  it("is won by the first seat to 5 points", () => {
    let state = withBalls({ ...fresh(), points: { p1: 4, p2: 2 } }, ball(20, 2, 0, -70));
    state = wait(state, 3);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.view(state, "p1").ended).toBe(true);
    const frozen = wait(state, 5);
    expect(frozen.balls).toEqual(state.balls);
    const loss = wait(withBalls({ ...fresh(), points: { p1: 1, p2: 4 } }, ball(20, 158, 0, 70)), 3);
    expect(core.outcome(loss)).toEqual({ winner: "p2" });
  });

  it("ends a stalled match by the guard: the leader wins, equal points draw", () => {
    const late = { ...fresh(), tick: GUARD_TICKS - 1 };
    expect(core.outcome(wait(late, 1))).toEqual({ winner: "draw" });
    expect(core.outcome(wait({ ...late, points: { p1: 3, p2: 1 } }, 1))).toEqual({ winner: "p1" });
    expect(core.outcome(wait({ ...late, points: { p1: 0, p2: 2 } }, 1))).toEqual({ winner: "p2" });
  });

  it("always ends: two idle paddles still finish within the guard", () => {
    let state = fresh(5);
    let steps = 0;
    while (core.outcome(state) === null && steps <= GUARD_TICKS) {
      state = wait(state, 1, steps);
      steps += 1;
    }
    expect(core.outcome(state)).not.toBeNull();
  });
});

describe("101 Brick Rally determinism", () => {
  it("gives the same state for the same seed and inputs", () => {
    const run = () => {
      let state = fresh(11);
      const rng = makeRng(11);
      for (let i = 0; i < 1200; i += 1) {
        if (i % 30 === 0 && core.isLegal(state, "p1", { type: "move", x: (i * 7) % 100 })) {
          state = send(state, "p1", { type: "move", x: (i * 7) % 100 });
        }
        state = core.step?.(state, { rng }) ?? state;
      }
      return state;
    };
    expect(run()).toEqual(run());
  });
});
