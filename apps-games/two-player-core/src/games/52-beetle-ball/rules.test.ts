import { describe, expect, it } from "vitest";
import {
  ACCEL_PER_TICK,
  ARENA_H,
  ARENA_W,
  BALL_MAX_SPEED,
  BALL_R,
  BEETLE_R,
  BEETLE_SPEED,
  MITES,
  NUDGE_AT,
  NUDGE_SPEED,
  ROUND_TICKS,
  STUN_TICKS,
  WARN_R,
} from "./constants";
import { fresh, makeRng, send, stick, wait, withBall, withBeetle } from "./helpers.testkit";
import { core, metadata } from "./index";
import { scare, stickToWorld, timeUp } from "./rules";
import { contain, steered } from "./table";

const speed = (m: { vx: number; vy: number }): number => Math.hypot(m.vx, m.vy);

describe("52 beetle ball: setup and metadata", () => {
  it("has the catalog metadata and the default first-to-3 match", () => {
    expect(metadata).toEqual({
      id: 52,
      slug: "beetle-ball",
      name: "Beetle Ball",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("52-beetle-ball");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
    expect(core.bot).toBeDefined();
  });

  it("starts the beetles at their spots and the ball at rest in the middle", () => {
    const state = fresh();
    expect(state.beetles.p1).toEqual({ x: 50, y: 120, vx: 0, vy: 0, stun: 0 });
    expect(state.beetles.p2).toEqual({ x: 50, y: 40, vx: 0, vy: 0, stun: 0 });
    expect(state.ball).toEqual({ x: 50, y: 80, vx: 0, vy: 0 });
    expect(Math.hypot(state.nudge.x, state.nudge.y)).toBeCloseTo(NUDGE_SPEED, 9);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
  });

  it("nudges the ball toward the seat that moves first, one second into the round", () => {
    const toP1 = fresh(3, "p1");
    const toP2 = fresh(3, "p2");
    expect(toP1.nudge.y).toBeGreaterThan(0);
    expect(toP2.nudge.y).toBeLessThan(0);
    expect(toP2.nudge.x).toBeCloseTo(toP1.nudge.x, 9);
    const before = wait(toP1, NUDGE_AT);
    expect(before.ball).toEqual(toP1.ball);
    const after = wait(toP1, NUDGE_AT + 1);
    expect(speed(after.ball)).toBeGreaterThan(5);
    expect(speed(after.ball)).toBeLessThan(NUDGE_SPEED + 0.1);
    expect(after.ball.y).toBeGreaterThan(80);
    expect(wait(toP2, NUDGE_AT + 1).ball.y).toBeLessThan(80);
  });

  it("is deterministic: the same seed and inputs give the same state", () => {
    const play = () => {
      let state = fresh(7);
      state = stick(state, "p1", 0.5, 1);
      state = wait(state, 120, 3);
      state = stick(state, "p2", -1, 0.3);
      return wait(state, 300, 3);
    };
    expect(play()).toEqual(play());
    expect(fresh(7).nudge).not.toEqual(fresh(8).nudge);
  });
});

describe("52 beetle ball: steering", () => {
  it("turns a seat's stick into the arena frame: up on screen is toward the middle", () => {
    expect(stickToWorld("p1", 0, 1)).toEqual({ x: 0, y: -1 });
    expect(stickToWorld("p1", 1, 0).x).toBe(1);
    expect(stickToWorld("p2", 0, 1).y).toBe(1);
    expect(stickToWorld("p2", 1, 0).x).toBe(-1);
    const diagonal = stickToWorld("p1", 3, 4);
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1, 9);
    expect(stickToWorld("p1", 0.3, 0.4)).toEqual({ x: 0.3, y: -0.4 });
  });

  it("reaches full speed in about 0.15 s and no more", () => {
    let state = stick(fresh(), "p1", 1, 0);
    state = wait(state, 1);
    expect(state.beetles.p1.vx).toBeCloseTo(ACCEL_PER_TICK, 6);
    state = wait(state, 8);
    expect(state.beetles.p1.vx).toBeCloseTo(BEETLE_SPEED, 6);
    state = wait(state, 10);
    expect(speed(state.beetles.p1)).toBeLessThanOrEqual(BEETLE_SPEED + 1e-6);
    expect(state.beetles.p1.x).toBeGreaterThan(50);
  });

  it("faces the heading of its stick in the seat's own frame", () => {
    const up = wait(stick(fresh(), "p1", 0, 1), 20);
    expect(up.beetles.p1.y).toBeLessThan(120);
    const down = wait(stick(fresh(), "p2", 0, 1), 20);
    expect(down.beetles.p2.y).toBeGreaterThan(40);
    const left = wait(stick(fresh(), "p2", -1, 0), 20);
    expect(left.beetles.p2.x).toBeGreaterThan(50);
  });

  it("coasts to a stop within about 0.2 s of a release", () => {
    let state = wait(stick(fresh(), "p1", 1, 0), 30);
    state = send(state, "p1", { type: "release" });
    state = wait(state, 12);
    expect(speed(state.beetles.p1)).toBeLessThan(0.5);
    const rest = wait(state, 30);
    expect(rest.beetles.p1.x).toBeCloseTo(state.beetles.p1.x, 3);
  });

  it("moves toward the stick by at most one step's acceleration", () => {
    const beetle = { x: 50, y: 50, vx: 0, vy: 0, stun: 0 };
    expect(steered(beetle, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    expect(steered(beetle, { x: 1, y: 0 }).x).toBeCloseTo(ACCEL_PER_TICK, 9);
    expect(steered({ ...beetle, vx: 35 }, { x: 1, y: 0 }).x).toBe(BEETLE_SPEED);
    expect(steered({ ...beetle, stun: 5, vx: 10 }, { x: 1, y: 0 }).x).toBeCloseTo(
      10 - ACCEL_PER_TICK,
      9,
    );
  });

  it("keeps the beetles inside the walls", () => {
    let state = stick(stick(fresh(), "p1", 1, 0.2), "p2", -1, -0.2);
    for (let i = 0; i < 40; i += 1) {
      state = wait(state, 20, i);
      for (const seat of ["p1", "p2"] as const) {
        const b = state.beetles[seat];
        expect(b.x).toBeGreaterThanOrEqual(BEETLE_R - 1e-6);
        expect(b.x).toBeLessThanOrEqual(ARENA_W - BEETLE_R + 1e-6);
        expect(b.y).toBeGreaterThanOrEqual(BEETLE_R - 1e-6);
        expect(b.y).toBeLessThanOrEqual(ARENA_H - BEETLE_R + 1e-6);
      }
      if (state.result !== null) break;
    }
  });

  it("clamps a body that was squeezed out of the arena", () => {
    expect(contain({ x: -3, y: 80, vx: -5, vy: 2 }, 5)).toEqual({ x: 5, y: 80, vx: 0, vy: 2 });
    expect(contain({ x: 50, y: 170, vx: 1, vy: 9 }, 5)).toEqual({ x: 50, y: 155, vx: 1, vy: 0 });
    expect(contain({ x: 50, y: 80, vx: 1, vy: 9 }, 5)).toEqual({ x: 50, y: 80, vx: 1, vy: 9 });
  });
});

describe("52 beetle ball: the ball", () => {
  it("slows down on its own (damping 1.2 per second)", () => {
    const state = wait(withBall(fresh(), { x: 50, y: 80, vx: 30, vy: 0 }), 60);
    expect(state.ball.vx).toBeLessThan(30 * Math.exp(-1.2) * 1.1);
    expect(state.ball.vx).toBeGreaterThan(30 * Math.exp(-1.2) * 0.9);
  });

  it("bounces off a wall keeping about 80% of its speed", () => {
    let state = withBall(fresh(), { x: 20, y: 80, vx: -40, vy: 0 });
    state = withBeetle(withBeetle(state, "p1", { x: 80, y: 130 }), "p2", { x: 80, y: 30 });
    let min = 0;
    for (let i = 0; i < 60; i += 1) {
      state = wait(state, 1, i);
      min = Math.min(min, state.ball.vx);
    }
    expect(state.ball.vx).toBeGreaterThan(0);
    expect(state.ball.x).toBeGreaterThanOrEqual(BALL_R - 1e-6);
    expect(min).toBeLessThanOrEqual(-35);
  });

  it("never goes faster than 70 units per second", () => {
    const state = wait(withBall(fresh(), { vx: 500, vy: 200 }), 1);
    expect(speed(state.ball)).toBeLessThanOrEqual(BALL_MAX_SPEED + 1e-6);
  });

  it("is pushed by contact: a beetle behind it drives it across the arena", () => {
    let state = withBeetle(withBall(fresh(), { x: 50, y: 80 }), "p1", { x: 50, y: 95 });
    state = stick(state, "p1", 0, 1);
    state = wait(state, 40);
    expect(state.ball.y).toBeLessThan(80);
    expect(state.beetles.p1.y).toBeLessThan(95);
  });

  it("is not stopped by the mites", () => {
    let state = withBall(fresh(), { x: 30, y: 30, vx: -30, vy: -30 });
    state = withBeetle(withBeetle(state, "p1", { x: 80, y: 130 }), "p2", { x: 80, y: 30 });
    state = wait(state, 12);
    expect(state.ball.x).toBeLessThan(28);
    expect(state.beetles.p1.stun).toBe(0);
  });
});

describe("52 beetle ball: goals", () => {
  const carry = (seat: "p1" | "p2") => {
    // the seat's beetle stands on the far side of the ball and pushes it into its own base
    const ballY = seat === "p1" ? 120 : 40;
    let state = withBall(fresh(), { x: 50, y: ballY });
    state = withBeetle(state, seat, { x: 50, y: seat === "p1" ? 105 : 55 });
    state = withBeetle(state, seat === "p1" ? "p2" : "p1", { x: 85, y: seat === "p1" ? 30 : 130 });
    state = stick(state, seat, 0, -1);
    let steps = 0;
    while (state.result === null && steps < 300) {
      state = wait(state, 1, steps);
      steps += 1;
    }
    return state;
  };

  it("scores for seat 1 when the ball is pushed into its base (the bottom strip)", () => {
    const state = carry("p1");
    expect(state.result).toBe("p1");
    expect(state.ball.y).toBeGreaterThanOrEqual(148);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
  });

  it("scores for seat 2 when the ball is pushed into its base (the top strip)", () => {
    const state = carry("p2");
    expect(state.result).toBe("p2");
    expect(state.ball.y).toBeLessThanOrEqual(12);
  });

  it("does not score a ball in a corner: it just bounces off the wall", () => {
    let state = withBall(fresh(), { x: 10, y: 140, vx: 0, vy: 40 });
    state = withBeetle(withBeetle(state, "p1", { x: 70, y: 120 }), "p2", { x: 70, y: 40 });
    state = wait(state, 60);
    expect(state.result).toBeNull();
    expect(state.ball.y).toBeLessThan(155);
  });

  it("stops the world once the round is decided", () => {
    const done = carry("p1");
    expect(wait(done, 10)).toBe(done);
    expect(core.isLegal(done, "p1", { type: "release" })).toBe(false);
  });

  it("can score an own goal: pushing the ball into the rival's base gives the rival the point", () => {
    let state = withBall(fresh(), { x: 50, y: 40 });
    state = withBeetle(withBeetle(state, "p1", { x: 50, y: 55 }), "p2", { x: 85, y: 130 });
    state = stick(state, "p1", 0, 1);
    let steps = 0;
    while (state.result === null && steps < 300) {
      state = wait(state, 1, steps);
      steps += 1;
    }
    expect(state.result).toBe("p2");
  });
});

describe("52 beetle ball: the round clock", () => {
  it("ends at 40 s for the seat whose base the ball is nearer to", () => {
    const late = { ...fresh(), tick: ROUND_TICKS - 1 };
    const rest = (y: number) =>
      wait(
        withBeetle(withBeetle(withBall(late, { y }), "p1", { x: 85, y: 130 }), "p2", {
          x: 85,
          y: 30,
        }),
        1,
      );
    expect(rest(100).result).toBe("p1");
    expect(rest(60).result).toBe("p2");
    expect(rest(80).result).toBe("draw");
    expect(rest(81).result).toBe("draw");
    expect(rest(82).result).toBe("p1");
    expect(rest(78).result).toBe("p2");
    expect(wait(late, 0).result).toBeNull();
    expect(rest(100).tick).toBe(ROUND_TICKS);
  });

  it("calls a drawn replay a draw with no points", () => {
    expect(timeUp({ x: 50, y: 80, vx: 0, vy: 0 })).toBe("draw");
    const state = { ...fresh(), result: "draw" as const };
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });
});

describe("52 beetle ball: mites", () => {
  it("scares a beetle that comes within 16 units: stunned for 1 s and shoved out to 24", () => {
    const [mite] = MITES;
    const state = withBeetle(fresh(), "p1", { x: 15, y: 15 });
    const next = wait(state, 1);
    const b = next.beetles.p1;
    expect(b.stun).toBe(STUN_TICKS);
    expect(Math.hypot(b.x - mite.x, b.y - mite.y)).toBeCloseTo(WARN_R + 8, 5);
    expect(b.vx).toBe(0);
    expect(b.vy).toBe(0);
  });

  it("cannot steer while stunned, then steers again", () => {
    let state = wait(withBeetle(fresh(), "p1", { x: 15, y: 15 }), 1);
    const shoved = state.beetles.p1;
    state = stick(state, "p1", 1, 0);
    state = wait(state, 30);
    expect(state.beetles.p1.x).toBeCloseTo(shoved.x, 6);
    expect(state.beetles.p1.stun).toBe(STUN_TICKS - 30);
    state = wait(state, 70);
    expect(state.beetles.p1.stun).toBe(0);
    expect(state.beetles.p1.x).toBeGreaterThan(shoved.x + 5);
  });

  it("does not scare again while stunned, and ignores beetles outside the radius", () => {
    const inside = { x: 12, y: 12, vx: 3, vy: 3, stun: 20 };
    expect(scare(inside)).toBe(inside);
    const outside = { x: 30, y: 30, vx: 0, vy: 0, stun: 0 };
    expect(scare(outside)).toBe(outside);
  });

  it("shoves a beetle sitting exactly on a mite toward the middle, and keeps it inside the walls", () => {
    for (const mite of MITES) {
      const shoved = scare({ x: mite.x, y: mite.y, vx: 0, vy: 0, stun: 0 });
      expect(shoved.stun).toBe(STUN_TICKS);
      expect(Math.hypot(shoved.x - mite.x, shoved.y - mite.y)).toBeGreaterThan(WARN_R);
      expect(Math.abs(shoved.x - 50)).toBeLessThan(Math.abs(mite.x - 50));
      expect(Math.abs(shoved.y - 80)).toBeLessThan(Math.abs(mite.y - 80));
    }
    const edge = scare({ x: 22, y: 5, vx: 0, vy: 0, stun: 0 });
    expect(edge.y).toBeGreaterThanOrEqual(BEETLE_R);
    expect(Math.hypot(edge.x - 8, edge.y - 8)).toBeGreaterThan(WARN_R);
  });

  it("scares beetles at all four corners", () => {
    for (const mite of MITES) {
      const toward = { x: mite.x < 50 ? 6 : -6, y: mite.y < 80 ? 6 : -6 };
      const state = withBeetle(fresh(), "p2", { x: mite.x + toward.x, y: mite.y + toward.y });
      expect(wait(state, 1).beetles.p2.stun).toBe(STUN_TICKS);
    }
  });
});

describe("52 beetle ball: illegal input", () => {
  it("rejects malformed actions, other seats' actions and bad numbers", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "steer", x: Number.NaN, y: 0 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", x: 0, y: Number.POSITIVE_INFINITY })).toBe(
      false,
    );
    expect(core.isLegal(state, "p1", { type: "steer", seat: "p2", x: 0, y: 1 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "release", seat: "p2" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "release", seat: "p2" })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "steer", seat: "p9" as never, x: 0, y: 1 })).toBe(
      false,
    );
    expect(core.isLegal(state, "p1", { type: "kick" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p1", "steer" as never)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", x: "1", y: 0 } as never)).toBe(false);
    expect(() => send(state, "p1", { type: "steer", x: Number.NaN, y: 0 })).toThrow(
      /cannot send steer/,
    );
  });

  it("clamps an over-long stick instead of refusing it", () => {
    const state = stick(fresh(), "p1", 5, 5);
    expect(Math.hypot(state.sticks.p1.x, state.sticks.p1.y)).toBeCloseTo(1, 9);
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = structuredClone(state);
    stick(state, "p1", 1, 0);
    wait(state, 50);
    expect(state).toEqual(copy);
  });
});

describe("52 beetle ball: what each seat sees", () => {
  it("shows seat 1 the arena as it is, with its base at the bottom", () => {
    const state = stick(withBall(fresh(), { x: 30, y: 60, vx: 4, vy: -2 }), "p1", 0.3, 0.4);
    const view = core.view(state, "p1");
    expect(view.you).toBe("p1");
    expect(view.me).toEqual(state.beetles.p1);
    expect(view.rival).toEqual(state.beetles.p2);
    expect(view.ball).toEqual({ x: 30, y: 60, vx: 4, vy: -2 });
    expect(view.mites).toEqual(MITES.map((m) => ({ x: m.x, y: m.y })));
    expect(view.stick).toEqual({ x: 0.3, y: 0.4 });
    expect(view.left).toBe(ROUND_TICKS);
    expect(view.result).toBeNull();
  });

  it("turns everything half a turn for seat 2", () => {
    const state = stick(
      withBeetle(withBall(fresh(), { x: 30, y: 60, vx: 4, vy: -2 }), "p2", {
        x: 20,
        y: 30,
        vx: 1,
        vy: 2,
      }),
      "p2",
      0.3,
      0.4,
    );
    const view = core.view({ ...state, tick: 100 }, "p2");
    expect(view.me).toEqual({ x: 80, y: 130, vx: -1, vy: -2, stun: 0 });
    expect(view.rival).toEqual({ x: 50, y: 40, vx: 0, vy: 0, stun: 0 });
    expect(view.ball).toEqual({ x: 70, y: 100, vx: -4, vy: 2 });
    expect(view.mites[0]).toEqual({ x: 92, y: 152 });
    expect(view.stick).toEqual({ x: 0.3, y: 0.4 });
    expect(view.left).toBe(ROUND_TICKS - 100);
  });

  it("makes both seats' views of one round agree about the ball", () => {
    const state = wait(stick(stick(fresh(5), "p1", 0.3, 1), "p2", -0.2, 1), 90, 2);
    const a = core.view(state, "p1").ball;
    const b = core.view(state, "p2").ball;
    expect(a.x + b.x).toBeCloseTo(ARENA_W, 9);
    expect(a.y + b.y).toBeCloseTo(ARENA_H, 9);
    expect(a.vx + b.vx).toBeCloseTo(0, 9);
  });

  it("round-trips the rng the harness hands out", () => {
    expect(makeRng(1).next()).toBe(makeRng(1).next());
  });
});
