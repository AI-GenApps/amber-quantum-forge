import { describe, expect, it } from "vitest";
import { flightSteps, flyBall, hoopOf, restingBall, shoot, spreadOf } from "./ball";
import {
  CARRY_SPEED,
  GUARD_TICKS,
  HOOP_BOTTOM,
  HOOP_TOP,
  MID_Y,
  PAUSE_TICKS,
  PLAYER_R,
  PLAYER_SPEED,
  SHOT_CLOCK,
  START,
  TARGET_BASKETS,
} from "./constants";
import { act, carrying, fresh, loose, makeRng, wait, withPlayer } from "./helpers.testkit";
import { canPick, core, metadata } from "./index";
import type { HoopsState } from "./types";

/** A shot from 24 units out, standing still: the spread is inside the score radius, so it scores. */
const closeShot = (seat: "p1" | "p2" = "p1", seed = 1): HoopsState => {
  const hoop = hoopOf(seat);
  const spot = { x: 50, y: seat === "p1" ? hoop.y + 24 : hoop.y - 24 };
  const state = carrying(withPlayer(fresh(seed, seat), seat, spot), seat);
  return act(state, seat, { type: "release" }, seed);
};

describe("112 hoops duel: set-up", () => {
  it("has the catalog metadata and the core id", () => {
    expect(metadata).toEqual({
      id: 112,
      slug: "hoops-duel",
      name: "Hoops Duel",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("112-hoops-duel");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("starts with the first seat holding the ball at its feet and both on their start spots", () => {
    for (const first of ["p1", "p2"] as const) {
      const state = fresh(3, first);
      expect(state.ball.holder).toBe(first);
      expect(state.ball.x).toBe(START[first].x);
      expect(state.ball.y).toBe(START[first].y);
      expect(state.players.p1).toMatchObject(START.p1);
      expect(state.players.p2).toMatchObject(START.p2);
      expect(core.actor(state)).toBe("both");
      expect(core.outcome(state)).toBeNull();
      expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    }
  });
});

describe("112 hoops duel: inputs", () => {
  it("accepts steers and releases from either seat, with the sender as the seat or none", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "steer", x: 0.5, y: 1 })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "steer", seat: "p2", x: -1, y: 0 })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "release" })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "release", seat: "p1" })).toBe(true);
  });

  it("refuses another seat's name, bad numbers, unknown actions and play after the end", () => {
    const state = fresh();
    const bad = (action: unknown, seat: "p1" | "p2" = "p1", s = state) =>
      core.isLegal(s, seat, action as never);
    expect(bad({ type: "steer", seat: "p2", x: 0, y: 0 })).toBe(false);
    expect(bad({ type: "release", seat: "p2" })).toBe(false);
    expect(bad({ type: "steer", x: Number.NaN, y: 0 })).toBe(false);
    expect(bad({ type: "steer", x: 0, y: Number.POSITIVE_INFINITY })).toBe(false);
    expect(bad({ type: "steer", x: "1", y: 0 })).toBe(false);
    expect(bad({ type: "shoot" })).toBe(false);
    expect(bad(null)).toBe(false);
    expect(bad("release")).toBe(false);
    expect(bad({ type: "release" }, "p3" as never)).toBe(false);
    expect(bad({ type: "release" }, "p1", { ...state, winner: "p1" })).toBe(false);
    expect(() => act({ ...state, winner: "p1" }, "p1", { type: "release" })).toThrow(
      /p1 cannot send release/,
    );
  });

  it("writes the stick into the court frame: up runs toward the far hoop for both seats", () => {
    const one = act(fresh(), "p1", { type: "steer", x: 0.6, y: 0.8 });
    expect(one.players.p1.sx).toBeCloseTo(0.6, 6);
    expect(one.players.p1.sy).toBeCloseTo(-0.8, 6);
    const two = act(fresh(), "p2", { type: "steer", x: 0.6, y: 0.8 });
    expect(two.players.p2.sx).toBeCloseTo(-0.6, 6);
    expect(two.players.p2.sy).toBeCloseTo(0.8, 6);
    const long = act(fresh(), "p1", { type: "steer", x: 3, y: 4 });
    expect(Math.hypot(long.players.p1.sx, long.players.p1.sy)).toBeCloseTo(1, 6);
  });
});

describe("112 hoops duel: moving", () => {
  it("accelerates to 50 units a second, and to 42 while carrying", () => {
    const free = wait(
      act(withPlayer(loose(fresh(), { x: 5, y: 5 }), "p1", { y: 150 }), "p1", {
        type: "steer",
        x: 0,
        y: 1,
      }),
      60,
    );
    expect(Math.hypot(free.players.p1.vx, free.players.p1.vy)).toBeCloseTo(PLAYER_SPEED, 6);
    const carry = wait(act(fresh(), "p1", { type: "steer", x: 0, y: 1 }), 60);
    expect(Math.hypot(carry.players.p1.vx, carry.players.p1.vy)).toBeCloseTo(CARRY_SPEED, 6);
    expect(carry.ball.x).toBeCloseTo(carry.players.p1.x, 6);
    expect(carry.ball.y).toBeCloseTo(carry.players.p1.y, 6);
  });

  it("keeps a player without the ball in its own half, and lets a carrier cross", () => {
    const rival = act(loose(fresh(), { x: 5, y: 5 }), "p1", { type: "steer", x: 0, y: 1 });
    const walked = wait(rival, 240);
    expect(walked.players.p1.y).toBeGreaterThanOrEqual(MID_Y);
    const top = act(loose(fresh(), { x: 5, y: 185 }), "p2", { type: "steer", x: 0, y: -1 });
    expect(wait(top, 240).players.p2.y).toBeLessThan(MID_Y);
    const carrier = wait(act(fresh(), "p1", { type: "steer", x: 0, y: 1 }), 240);
    expect(carrier.players.p1.y).toBeLessThan(MID_Y);
  });

  it("walks a player home when it is left in the rival's half without the ball", () => {
    const state = act(loose(withPlayer(fresh(), "p1", { x: 15, y: 40 }), { x: 5, y: 5 }), "p1", {
      type: "steer",
      x: 0,
      y: 1,
    });
    const home = wait(state, 120);
    expect(home.players.p1.y).toBeGreaterThanOrEqual(MID_Y);
  });

  it("keeps players on the court and pushes overlapping players apart", () => {
    const edge = wait(act(fresh(), "p1", { type: "steer", x: 1, y: 0 }), 400);
    expect(edge.players.p1.x).toBeLessThanOrEqual(100 - PLAYER_R);
    const on = withPlayer(withPlayer(fresh(), "p1", { x: 50, y: 100 }), "p2", { x: 52, y: 100 });
    const apart = wait(loose(on, { x: 5, y: 5 }), 3);
    expect(
      Math.hypot(apart.players.p1.x - apart.players.p2.x, apart.players.p1.y - apart.players.p2.y),
    ).toBeGreaterThan(2 * PLAYER_R - 2);
    const stacked = withPlayer(withPlayer(fresh(), "p1", { x: 50, y: 100 }), "p2", {
      x: 50,
      y: 100,
    });
    const split = wait(loose(stacked, { x: 5, y: 5 }), 1);
    expect(split.players.p1.y).not.toBe(split.players.p2.y);
  });

  it("stops the stick when the thumb lifts without the ball", () => {
    let state = act(loose(fresh(), { x: 5, y: 5 }), "p1", { type: "steer", x: 1, y: 0 });
    state = wait(state, 30);
    state = act(state, "p1", { type: "release" });
    expect(state.players.p1.sx).toBe(0);
    expect(wait(state, 60).players.p1.vx).toBe(0);
    expect(state.ball.holder).toBeNull();
  });
});

describe("112 hoops duel: shooting", () => {
  it("measures the spread and flight time from the distance", () => {
    expect(spreadOf(26, 0)).toBeCloseTo(3.06, 6);
    expect(spreadOf(40, 42)).toBeCloseTo(1.5 + 2.4 + 3.36, 6);
    expect(flightSteps(0)).toBe(45);
    expect(flightSteps(150)).toBe(105);
  });

  it("lifts the ball toward the far hoop and keeps it out of reach until it lands", () => {
    const state = closeShot();
    expect(state.ball.holder).toBeNull();
    expect(state.ball.shooter).toBe("p1");
    expect(state.ball.inFlight).toBe(true);
    expect(state.ball.z).toBe(12);
    expect(state.ball.vy).toBeLessThan(0);
    expect(state.players.p1.sx).toBe(0);
  });

  it("always scores a standing shot from 24 units, whatever the seed", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      for (const seat of ["p1", "p2"] as const) {
        const end = wait(closeShot(seat, seed), 120, seed);
        expect(end.baskets[seat], `seed ${seed} ${seat}`).toBe(1);
        expect(end.baskets[seat === "p1" ? "p2" : "p1"]).toBe(0);
      }
    }
  });

  it("misses a long shot more often than it scores, and the miss comes down loose", () => {
    let made = 0;
    let missed = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      const far = act(
        carrying(withPlayer(fresh(seed), "p1", { x: 50, y: 110 }), "p1"),
        "p1",
        { type: "release" },
        seed,
      );
      const end = wait(far, 200, seed);
      if (end.baskets.p1 > 0) made += 1;
      else {
        missed += 1;
        expect(end.ball.inFlight).toBe(false);
      }
    }
    expect(missed).toBeGreaterThan(made);
    expect(made).toBeGreaterThan(0);
  });

  it("cannot be picked up in flight, even by a player right under it", () => {
    let state = closeShot("p1", 2);
    state = withPlayer(state, "p2", { x: 50, y: 40 });
    for (let i = 0; i < 20; i += 1) {
      state = wait(state, 1);
      expect(state.ball.holder).toBeNull();
    }
  });

  it("forces a shot with double spread when the 6 s shot clock runs out", () => {
    let state = carrying(withPlayer(fresh(), "p1", { x: 50, y: 40 }), "p1");
    state = { ...state, ball: { ...state.ball, held: SHOT_CLOCK - 2 } };
    expect(core.view(state, "p1").shotLeft).toBe(2);
    expect(core.view(state, "p2").shotLeft).toBe(0);
    const forced = wait(state, 2);
    expect(forced.ball.holder).toBeNull();
    expect(forced.ball.inFlight).toBe(true);
    const spreads = new Set<number>();
    for (let seed = 1; seed <= 20; seed += 1) {
      const shot = shoot("p1", state.players.p1, true, makeRng(seed));
      spreads.add(Math.round(shot.vx));
    }
    expect(spreads.size).toBeGreaterThan(5);
  });

  it("only shoots on a release by the carrier", () => {
    const state = loose(fresh(), { x: 20, y: 120 });
    expect(act(state, "p1", { type: "release" }).ball).toEqual(state.ball);
    const carried = act(fresh(1, "p1"), "p2", { type: "release" });
    expect(carried.ball.holder).toBe("p1");
    const paused = { ...fresh(), phase: "pause" as const, pauseLeft: 10 };
    expect(act(paused, "p1", { type: "release" }).ball.holder).toBe("p1");
  });
});

describe("112 hoops duel: picking the ball up", () => {
  const ball = (x: number, y: number, extra = {}) => ({ ...restingBall(x, y), ...extra });
  const near = { x: 50, y: 140, vx: 0, vy: 0, sx: 0, sy: 0 };

  it("takes a low loose ball within 11 units in the seat's own half", () => {
    expect(canPick(ball(55, 140), near, "p1")).toBe(true);
    expect(canPick(ball(65, 140), near, "p1")).toBe(false);
    expect(canPick(ball(55, 140, { z: 12 }), near, "p1")).toBe(false);
    expect(canPick(ball(55, 140, { holder: "p2" }), near, "p1")).toBe(false);
    expect(canPick(ball(55, 140, { inFlight: true }), near, "p1")).toBe(false);
  });

  it("never takes a ball in the rival's half", () => {
    const high = { ...near, y: 60 };
    expect(canPick(ball(50, 60), high, "p1")).toBe(false);
    expect(canPick(ball(50, 60), high, "p2")).toBe(true);
    expect(canPick(ball(50, MID_Y), { ...near, y: MID_Y }, "p1")).toBe(true);
  });

  it("locks a shooter out of its own ball for 0.4 s", () => {
    expect(canPick(ball(55, 140, { shooter: "p1", shotAge: 10 }), near, "p1")).toBe(false);
    expect(canPick(ball(55, 140, { shooter: "p1", shotAge: 24 }), near, "p1")).toBe(true);
    expect(canPick(ball(55, 140, { shooter: "p1", shotAge: 3 }), near, "p2")).toBe(false);
  });

  it("picks a rolling ball up in a step and holds it at the feet", () => {
    const state = loose(fresh(), { x: 56, y: 140 });
    const next = wait(state, 1);
    expect(next.ball.holder).toBe("p1");
    expect(next.ball.z).toBe(6);
    const rival = wait(loose(fresh(), { x: 50, y: 45 }), 1);
    expect(rival.ball.holder).toBe("p2");
  });
});

describe("112 hoops duel: the ball", () => {
  it("bounces up at 0.7 of its speed and rolls to a stop", () => {
    let state = { ...restingBall(30, 120), z: 20, vz: -30 };
    let bounced = false;
    for (let i = 0; i < 600; i += 1) {
      const before = state;
      state = flyBall(state).ball;
      if (before.vz < 0 && state.vz > 0) {
        bounced = true;
        expect(state.vz).toBeGreaterThan(0.5 * Math.abs(before.vz));
        expect(state.vz).toBeLessThan(0.7 * Math.abs(before.vz) + 1);
      }
    }
    expect(bounced).toBe(true);
    expect(state.z).toBe(0);
    state = { ...state, vx: 30, vy: 0 };
    for (let i = 0; i < 200; i += 1) state = flyBall(state).ball;
    expect(state.vx).toBe(0);
  });

  it("hits the rim between 3.2 and 7 units: up and away, and loose", () => {
    const start = {
      ...restingBall(HOOP_TOP.x + 5, HOOP_TOP.y),
      z: 22.2,
      vz: -30,
      inFlight: true,
      shooter: "p1" as const,
    };
    const { ball, scored } = flyBall(start);
    expect(scored).toBeNull();
    expect(ball.inFlight).toBe(false);
    expect(ball.vz).toBeGreaterThanOrEqual(15);
    expect(ball.vx).toBeGreaterThan(0);
    const centre = { ...start, x: HOOP_TOP.x + 5, vx: 0 };
    expect(flyBall(centre).ball.z).toBe(22);
    const exact = flyBall({ ...start, x: HOOP_TOP.x, y: HOOP_TOP.y + 4, vy: 0 });
    expect(exact.scored).toBeNull();
    const on = flyBall({ ...start, x: HOOP_TOP.x, y: HOOP_TOP.y });
    expect(on.scored).toBe("p1");
    const centred = flyBall({ ...start, x: HOOP_BOTTOM.x, y: HOOP_BOTTOM.y });
    expect(centred.scored).toBe("p2");
    const dead = flyBall({ ...start, x: HOOP_TOP.x, y: HOOP_TOP.y, vz: -30 });
    expect(dead.ball.vx).toBe(0);
  });

  it("does not score a pass outside 7 units, or one that rises through the ring", () => {
    const wide = flyBall({
      ...restingBall(HOOP_TOP.x + 9, HOOP_TOP.y),
      z: 22.2,
      vz: -30,
      inFlight: true,
    });
    expect(wide.scored).toBeNull();
    expect(wide.ball.inFlight).toBe(true);
    const rising = flyBall({ ...restingBall(HOOP_TOP.x, HOOP_TOP.y), z: 21.9, vz: 30 });
    expect(rising.scored).toBeNull();
  });

  it("throws the ball back off the board when it is above the board height", () => {
    const high = flyBall({ ...restingBall(50, 8.05), z: 18, vy: -20, vz: 0, inFlight: true });
    expect(high.ball.vy).toBeGreaterThan(0);
    expect(high.ball.inFlight).toBe(false);
    const low = flyBall({ ...restingBall(50, 8.05), z: 8, vy: -20, vz: 0, inFlight: true });
    expect(low.ball.vy).toBeLessThan(0);
    const side = flyBall({ ...restingBall(70, 8.05), z: 18, vy: -20, vz: 0, inFlight: true });
    expect(side.ball.vy).toBeLessThan(0);
    const bottom = flyBall({ ...restingBall(50, 181.95), z: 18, vy: 20, vz: 0, inFlight: true });
    expect(bottom.ball.vy).toBeLessThan(0);
  });

  it("brings a ball that leaves the court back to the nearest line point, loose", () => {
    const out = flyBall({
      ...restingBall(99.9, 100),
      z: 5,
      vx: 40,
      vz: 10,
      shooter: "p2",
      inFlight: true,
    });
    expect(out.ball.x).toBe(100);
    expect(out.ball.z).toBe(0);
    expect(out.ball.vx).toBe(0);
    expect(out.ball.inFlight).toBe(false);
    expect(out.ball.shooter).toBe("p2");
    expect(flyBall({ ...restingBall(50, 0.05), vy: -30, z: 2, vz: 0 }).ball.y).toBe(0);
  });
});

describe("112 hoops duel: baskets and the end", () => {
  it("pauses after a basket, then the conceding seat serves from the start spots", () => {
    let state = wait(closeShot("p1"), 120);
    expect(state.baskets).toEqual({ p1: 1, p2: 0 });
    expect(state.phase).toBe("pause");
    expect(state.last?.scorer).toBe("p1");
    expect(state.server).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    state = act(state, "p1", { type: "steer", x: 1, y: 0 });
    state = wait(state, PAUSE_TICKS);
    expect(state.phase).toBe("play");
    expect(state.ball.holder).toBe("p2");
    expect(state.players.p1).toMatchObject({ ...START.p1, sx: 0, sy: 0 });
    expect(core.view(state, "p2").last?.scorer).toBe("p1");
  });

  it("ends the match at 5 baskets", () => {
    const base = closeShot("p2", 3);
    const state = wait({ ...base, baskets: { p1: 2, p2: TARGET_BASKETS - 1 } }, 120, 3);
    expect(state.winner).toBe("p2");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(core.actor(state)).toBeNull();
    expect(wait(state, 10)).toBe(state);
  });

  it("lets the leader win a stalled match after 150 s, and a level one is drawn", () => {
    const leading = { ...fresh(), tick: GUARD_TICKS - 1, baskets: { p1: 1, p2: 3 } };
    expect(core.outcome(wait(leading, 1))).toEqual({ winner: "p2" });
    const level = { ...fresh(), tick: GUARD_TICKS - 1 };
    expect(core.outcome(wait(level, 1))).toEqual({ winner: "draw" });
    const ahead = { ...fresh(), tick: GUARD_TICKS - 1, baskets: { p1: 2, p2: 0 } };
    expect(wait(ahead, 1).winner).toBe("p1");
  });
});

describe("112 hoops duel: view and determinism", () => {
  it("shows seat 2 the court turned half a turn, its own half at the bottom", () => {
    const state = fresh(1, "p2");
    const view = core.view(state, "p2");
    expect(view.me).toMatchObject({ x: 50, y: 190 - START.p2.y, carrying: true });
    expect(view.rival).toMatchObject({ x: 50, y: 190 - START.p1.y, carrying: false });
    expect(view.ball.x).toBe(50);
    expect(view.over).toBe(false);
    const moving = withPlayer(state, "p2", { vx: 10, vy: -20 });
    expect(core.view(moving, "p2").me).toMatchObject({ vx: -10, vy: 20 });
    expect(core.view(moving, "p1").rival).toMatchObject({ vx: 10, vy: -20 });
  });

  it("replays the same inputs into the same state", () => {
    const play = () => {
      let state = fresh(4);
      for (let i = 0; i < 600; i += 1) {
        if (i % 37 === 0)
          state = act(state, "p1", { type: "steer", x: Math.sin(i), y: Math.cos(i) }, i);
        if (i % 53 === 0)
          state = act(state, "p2", { type: "steer", x: Math.cos(i), y: Math.sin(i) }, i);
        if (i % 120 === 119) state = act(state, "p1", { type: "release" }, i);
        state = wait(state, 1, i);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});

describe("112 hoops duel: a fair start", () => {
  const init = (seed: number, firstSeat: "p1" | "p2") =>
    core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

  it("tosses a seeded coin for the starting edge, whichever seat the round names first", () => {
    const edges = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const s = init(seed, "p1");
      expect(init(seed, "p2")).toEqual(s);
      edges.add(s.server);
    }
    expect(edges).toEqual(new Set(["p1", "p2"]));
  });
});
