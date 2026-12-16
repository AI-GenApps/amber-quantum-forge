import { describe, expect, it } from "vitest";
import {
  aimAtRing,
  flap,
  fresh,
  makeRng,
  parked,
  ringOf,
  score,
  wait,
  withBall,
  withCourt,
} from "./helpers.testkit";
import { core, metadata } from "./index";
import { stepBall } from "./physics";
import { driftX, generateSpots, ringX } from "./ring";
import { applyFlap, spotOf } from "./rules";
import {
  BALL_RADIUS,
  BASKETS_TO_WIN,
  COURT_H,
  COURT_W,
  DRIFT_SPEED,
  FLAP_SPEED,
  FLOOR_BOUNCE,
  MAX_FALL,
  MIN_SPOT_DISTANCE,
  RESPAWN_STEPS,
  ROUND_CAP,
  SPOT_X,
  SPOT_Y,
} from "./types";

describe("87 hoop flap: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("87-hoop-flap");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 87,
      slug: "hoop-flap",
      name: "Hoop Flap",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("is a single round: first to 10 baskets", () => {
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
  });

  it("starts both balls in the middle of the court at the same height, drifting the same way", () => {
    const state = fresh(4);
    expect(state.courts.p1.ball).toEqual(state.courts.p2.ball);
    const { ball } = state.courts.p1;
    expect(ball.x).toBe(COURT_W / 2);
    expect(ball.y).toBe(COURT_H / 2);
    expect(Math.abs(ball.vx)).toBe(DRIFT_SPEED);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("is deterministic: the same seed gives the same round, another seed another ring order", () => {
    expect(fresh(3)).toEqual(fresh(3));
    expect(fresh(3).spots).not.toEqual(fresh(4).spots);
  });

  it("gives both seats the same ring sequence", () => {
    const state = fresh(2);
    expect(ringOf(state, "p1")).toEqual(ringOf(state, "p2"));
  });
});

describe("87 hoop flap: ring spots", () => {
  it("keeps every spot inside the allowed box and 120 pt from the one before", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const spots = generateSpots(makeRng(seed));
      expect(spots).toHaveLength(BASKETS_TO_WIN + 2);
      for (let i = 0; i < spots.length; i += 1) {
        const spot = spots[i];
        expect(spot?.x).toBeGreaterThanOrEqual(SPOT_X[0] - 0.5);
        expect(spot?.x).toBeLessThanOrEqual(SPOT_X[1] + 0.5);
        expect(spot?.y).toBeGreaterThanOrEqual(SPOT_Y[0] - 0.5);
        expect(spot?.y).toBeLessThanOrEqual(SPOT_Y[1] + 0.5);
        const previous = spots[i - 1];
        if (spot && previous) {
          expect(Math.hypot(spot.x - previous.x, spot.y - previous.y)).toBeGreaterThanOrEqual(
            MIN_SPOT_DISTANCE,
          );
        }
      }
    }
  });

  it("sways +/- 30 pt at 0.5 Hz from the third basket on, and not before", () => {
    expect(ringX(100, 30, 2)).toBe(100);
    expect(ringX(100, 0, 3)).toBe(100);
    expect(ringX(100, 30, 3)).toBeCloseTo(130, 6);
    expect(ringX(100, 90, 5)).toBeCloseTo(70, 6);
    expect(ringX(100, 120, 5)).toBeCloseTo(100, 6);
  });

  it("folds a drift against the side walls", () => {
    expect(driftX(100, 90, 1)).toBeCloseTo(190, 6);
    expect(driftX(COURT_W - BALL_RADIUS - 10, 90, 1)).toBeCloseTo(COURT_W - BALL_RADIUS - 80, 6);
    expect(driftX(BALL_RADIUS + 10, -90, 1)).toBeCloseTo(BALL_RADIUS + 80, 6);
    expect(driftX(100, 90, 0)).toBe(100);
  });
});

describe("87 hoop flap: the ball", () => {
  it("falls under gravity, capped at 520 pt/s", () => {
    let ball = { x: 100, y: 50, vx: 0, vy: 0 };
    ball = stepBall(ball);
    expect(ball.vy).toBeCloseTo(800 / 60, 6);
    for (let i = 0; i < 60; i += 1) ball = stepBall({ ...ball, y: 50 });
    expect(ball.vy).toBe(MAX_FALL);
  });

  it("flaps up at 300 pt/s and does not change the state it was given", () => {
    const state = fresh();
    const copy = structuredClone(state);
    const next = flap(state, "p1");
    expect(state).toEqual(copy);
    expect(next.courts.p1.ball.vy).toBe(FLAP_SPEED);
    expect(next.courts.p2.ball.vy).toBe(0);
  });

  it("rises about 56 pt after a flap and then falls back", () => {
    let state = flap(fresh(), "p1");
    let top = state.courts.p1.ball.y;
    for (let i = 0; i < 80; i += 1) {
      state = wait(state, 1);
      top = Math.min(top, state.courts.p1.ball.y);
    }
    expect(COURT_H / 2 - top).toBeGreaterThan(50);
    expect(COURT_H / 2 - top).toBeLessThan(62);
  });

  it("drifts sideways and turns at both side walls", () => {
    const state = withBall(fresh(), "p1", { x: COURT_W - BALL_RADIUS - 1, vx: DRIFT_SPEED });
    const turned = wait(state, 2);
    expect(turned.courts.p1.ball.vx).toBe(-DRIFT_SPEED);
    expect(turned.courts.p1.ball.x).toBeLessThanOrEqual(COURT_W - BALL_RADIUS);
    const left = wait(withBall(fresh(), "p1", { x: BALL_RADIUS + 1, vx: -DRIFT_SPEED }), 2);
    expect(left.courts.p1.ball.vx).toBe(DRIFT_SPEED);
    expect(left.courts.p1.ball.x).toBeGreaterThanOrEqual(BALL_RADIUS);
  });

  it("bounces on the soft floor with 0.6 of its speed and can never be lost", () => {
    const floor = COURT_H - BALL_RADIUS;
    const hit = stepBall({ x: 100, y: floor - 1, vx: 0, vy: 480 });
    expect(hit.y).toBe(floor);
    expect(hit.vy).toBeCloseTo(-(480 + 800 / 60) * FLOOR_BOUNCE, 6);
    let ball = { x: 100, y: 100, vx: 0, vy: 0 };
    for (let i = 0; i < 3000; i += 1) {
      ball = stepBall(ball);
      expect(ball.y).toBeLessThanOrEqual(floor);
      expect(ball.y).toBeGreaterThanOrEqual(BALL_RADIUS);
    }
    expect(ball.vy).toBe(0);
    expect(ball.y).toBe(floor);
  });

  it("stops against the ceiling", () => {
    const ball = stepBall({ x: 100, y: BALL_RADIUS + 1, vx: 0, vy: -300 });
    expect(ball.y).toBe(BALL_RADIUS);
    expect(ball.vy).toBe(0);
  });
});

describe("87 hoop flap: baskets", () => {
  it("scores when the ball centre drops through the ring within 36 pt of its centre", () => {
    const state = wait(aimAtRing(fresh(), "p1", 20), 1);
    expect(state.courts.p1.baskets).toBe(1);
    expect(state.courts.p2.baskets).toBe(0);
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 0 });
    expect(core.outcome(state)).toBeNull();
  });

  it("scores at exactly 36 pt off centre, either side, but not at 37", () => {
    expect(wait(aimAtRing(fresh(), "p1", 36), 1).courts.p1.baskets).toBe(1);
    expect(wait(aimAtRing(fresh(), "p1", -36), 1).courts.p1.baskets).toBe(1);
    expect(wait(aimAtRing(fresh(), "p1", 37), 1).courts.p1.baskets).toBe(0);
    expect(wait(aimAtRing(fresh(), "p1", -37), 1).courts.p1.baskets).toBe(0);
  });

  it("scores nothing for a pass up through the ring, and the ring stays", () => {
    const ring = ringOf(fresh(), "p1");
    const up = wait(withBall(fresh(), "p1", { x: ring.x, y: ring.y + 1, vx: 0, vy: -200 }), 3);
    expect(up.courts.p1.baskets).toBe(0);
    expect(ringOf(up, "p1")).toEqual(ring);
  });

  it("scores nothing for a ball that stays above the ring plane", () => {
    const ring = ringOf(fresh(), "p1");
    const state = wait(withBall(fresh(), "p1", { x: ring.x, y: ring.y - 60, vx: 0, vy: 0 }), 5);
    expect(state.courts.p1.baskets).toBe(0);
  });

  it("scores in the seat's own court only", () => {
    const state = wait(aimAtRing(fresh(), "p2"), 1);
    expect(state.courts.p2.baskets).toBe(1);
    expect(state.courts.p1.baskets).toBe(0);
  });

  it("takes the ring away for 0.4 s, then shows it at the next seeded spot", () => {
    const first = spotOf(fresh(), fresh().courts.p1);
    let state = wait(aimAtRing(fresh(), "p1"), 1);
    expect(core.view(state, "p1").ring.active).toBe(false);
    expect(state.courts.p1.respawn).toBe(RESPAWN_STEPS);
    // a ball dropping through while the ring is away scores nothing
    const second = spotOf(state, state.courts.p1);
    expect(second).toEqual(fresh().spots[1]);
    state = wait(withBall(state, "p1", { x: second.x, y: second.y - 1, vx: 0, vy: 200 }), 1);
    expect(state.courts.p1.baskets).toBe(1);
    state = wait(state, RESPAWN_STEPS);
    const view = core.view(state, "p1");
    expect(view.ring.active).toBe(true);
    expect(view.ring.baseX).toBe(second.x);
    expect(view.ring.y).toBe(second.y);
    expect(view.ring.age).toBeLessThanOrEqual(1);
    expect(second).not.toEqual(first);
  });

  it("makes the ring sway from the third basket on", () => {
    let state = fresh();
    for (let i = 0; i < 3; i += 1) state = wait(score(state, "p1"), RESPAWN_STEPS);
    expect(state.courts.p1.baskets).toBe(3);
    const view = core.view(state, "p1");
    expect(view.ring.swaying).toBe(true);
    const x0 = view.ring.x;
    const later = core.view(wait(state, 15), "p1");
    expect(later.ring.x).not.toBe(x0);
    expect(Math.abs(later.ring.x - later.ring.baseX)).toBeLessThanOrEqual(30);
    expect(core.view(fresh(), "p1").ring.swaying).toBe(false);
  });

  it("scores on the swayed ring position", () => {
    let state = fresh();
    for (let i = 0; i < 3; i += 1) state = wait(score(state, "p1"), RESPAWN_STEPS);
    state = wait(state, 20);
    expect(wait(aimAtRing(state, "p1", 10), 1).courts.p1.baskets).toBe(4);
  });
});

describe("87 hoop flap: winning", () => {
  const raceTo = (seat: "p1" | "p2", baskets: number) => {
    let state = fresh();
    for (let i = 0; i < baskets; i += 1) state = wait(score(state, seat), RESPAWN_STEPS);
    return state;
  };

  it("ends the match the step a seat scores its 10th basket", () => {
    const nine = raceTo("p1", BASKETS_TO_WIN - 1);
    expect(core.outcome(nine)).toBeNull();
    const done = wait(aimAtRing(nine, "p1"), 1);
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
  });

  it("lets seat 2 win too", () => {
    const done = wait(aimAtRing(raceTo("p2", 9), "p2"), 1);
    expect(core.outcome(done)).toEqual({ winner: "p2" });
  });

  it("gives a same-step tie to the cleaner pass, and to seat 1 on an exact tie", () => {
    let state = withCourt(raceTo("p1", 9), "p2", { baskets: 9 });
    state = withCourt(state, "p2", { respawn: 0, age: 0 });
    const both = (dx1: number, dx2: number) => {
      const set = aimAtRing(aimAtRing(state, "p1", dx1), "p2", dx2);
      return core.outcome(wait(set, 1));
    };
    expect(both(5, 20)).toEqual({ winner: "p1" });
    expect(both(20, 5)).toEqual({ winner: "p2" });
    expect(both(10, 10)).toEqual({ winner: "p1" });
  });

  it("freezes after the match is decided", () => {
    const done = wait(aimAtRing(raceTo("p1", 9), "p1"), 1);
    expect(wait(done, 30)).toEqual(done);
  });
});

describe("87 hoop flap: the 150 s guard", () => {
  it("ends a stalled match for the seat with more baskets", () => {
    const state = withCourt(parked(fresh()), "p1", { baskets: 1 });
    const almost = wait(state, ROUND_CAP - 1);
    expect(core.outcome(almost)).toBeNull();
    const end = wait(almost, 1);
    expect(end.tick).toBe(ROUND_CAP);
    expect(core.outcome(end)).toEqual({ winner: "p1" });
    expect(core.actor(end)).toBeNull();
  });

  it("calls equal baskets a draw with no points", () => {
    const end = wait(parked(fresh()), ROUND_CAP);
    expect(core.outcome(end)).toEqual({ winner: "draw" });
  });

  it("gives the guard to seat 2 when it has more", () => {
    const state = { ...withCourt(parked(fresh()), "p2", { baskets: 3 }), tick: ROUND_CAP - 1 };
    expect(core.outcome(wait(state, 1))).toEqual({ winner: "p2" });
  });
});

describe("87 hoop flap: illegal input", () => {
  it("rejects a malformed action", () => {
    const state = fresh();
    for (const bad of [{ type: "tap" }, { type: "flap2" }, {}, null, "flap"]) {
      expect(core.isLegal(state, "p1", bad as never)).toBe(false);
    }
    expect(core.isLegal(state, "p1", { type: "flap" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "flap" })).toBe(true);
  });

  it("refuses flaps once the match is decided and throws on a forced apply", () => {
    const done = { ...fresh(), winner: "p1" as const };
    expect(core.isLegal(done, "p2", { type: "flap" })).toBe(false);
    expect(() => applyFlap(done, "p2", { type: "flap" })).toThrow("hoop flap: p2 cannot flap now");
  });
});

describe("87 hoop flap: view", () => {
  it("shows the seat's own ball and ring, and the baskets of both seats", () => {
    let state = wait(aimAtRing(fresh(), "p1"), 1);
    state = withBall(state, "p2", { x: 111 });
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    expect(v1.you).toBe("p1");
    expect(v1.baskets).toEqual({ p1: 1, p2: 0 });
    expect(v2.baskets).toEqual({ p1: 1, p2: 0 });
    expect(v2.ball.x).toBe(111);
    expect(v1.ball.x).not.toBe(111);
    expect(v1.ring.baseX).toBe(state.spots[1]?.x);
    expect(v2.ring.baseX).toBe(state.spots[0]?.x);
    expect(v1.winner).toBeNull();
  });
});
