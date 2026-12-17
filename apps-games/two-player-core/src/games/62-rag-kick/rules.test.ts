import { describe, expect, it } from "vitest";
import {
  canHop,
  contactOf,
  cooledAfter,
  legAngle,
  partsOf,
  standing,
  startHop,
  stepAvatar,
} from "./avatar";
import { ROUND_TICKS } from "./constants";
import { clear, fresh, hop, makeRng, send, wait, withAvatar, withBall } from "./helpers.testkit";
import { core } from "./index";
import { goalOf } from "./rules";

describe("62 rag kick: setup", () => {
  it("starts both avatars on the ground at their posts and drops the ball at the centre", () => {
    const state = fresh();
    expect(state.avatars.p1).toMatchObject({ x: 50, h: 0, hop: null, recover: 0 });
    expect(state.avatars.p2).toMatchObject({ x: 110, h: 0, hop: null });
    expect(state.ball).toMatchObject({ x: 80, y: 35, vy: 0 });
    expect(state.result).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
  });

  it("nudges the dropped ball toward the named end, by seed", () => {
    expect(fresh(1, "p1").ball.vx).toBeLessThan(0);
    expect(fresh(1, "p2").ball.vx).toBeGreaterThan(0);
    expect(fresh(1, "p1").ball.vx).not.toBe(fresh(2, "p1").ball.vx);
    expect(fresh(7)).toEqual(fresh(7));
  });
});

describe("62 rag kick: hops", () => {
  it("accepts a hop from an avatar on the ground and refuses it mid hop and while landing", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "hop", dir: 1 })).toBe(true);
    const hopping = hop(state, "p1");
    expect(core.isLegal(hopping, "p1", { type: "hop", dir: 1 })).toBe(false);
    expect(core.isLegal(hopping, "p2", { type: "hop", dir: -1 })).toBe(true);
    expect(() => hop(hopping, "p1")).toThrow(/cannot hop/);
    const landing = wait(hopping, 33);
    expect(landing.avatars.p1.hop).toBeNull();
    expect(landing.avatars.p1.recover).toBe(12);
    expect(core.isLegal(landing, "p1", { type: "hop", dir: 1 })).toBe(false);
    const ready = wait(landing, 12);
    expect(core.isLegal(ready, "p1", { type: "hop", dir: 1 })).toBe(true);
    expect(canHop(ready.avatars.p1)).toBe(true);
  });

  it("rejects malformed input and another seat's name", () => {
    const state = fresh();
    for (const action of [
      null,
      {},
      { type: "hop" },
      { type: "hop", dir: 0 },
      { type: "hop", dir: 2 },
      { type: "jump", dir: 1 },
      5,
    ]) {
      expect(core.isLegal(state, "p1", action as never)).toBe(false);
    }
    expect(core.isLegal(state, "p1", { type: "hop", dir: 1, seat: "p2" })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "hop", dir: 1, seat: "p1" })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "hop", dir: 1, seat: "x" as never })).toBe(false);
  });

  it("travels 38 units per second and lands after 0.55 s", () => {
    const forward = wait(hop(fresh(), "p1", 1), 33);
    expect(forward.avatars.p1.x).toBeCloseTo(50 + (38 * 33) / 60, 6);
    const back = wait(hop(fresh(), "p1", -1), 33);
    expect(back.avatars.p1.x).toBeCloseTo(50 - (38 * 33) / 60, 6);
    expect(forward.avatars.p1.h).toBe(0);
  });

  it("seat 2 hops toward the rival's end, which is the other way in the world", () => {
    const forward = wait(hop(fresh(), "p2", 1), 33);
    expect(forward.avatars.p2.x).toBeCloseTo(110 - (38 * 33) / 60, 6);
    const back = wait(hop(fresh(), "p2", -1), 33);
    expect(back.avatars.p2.x).toBeGreaterThan(110);
  });

  it("rises to a few units and comes back down", () => {
    let state = hop(fresh(), "p1");
    let peak = 0;
    for (let i = 0; i < 33; i += 1) {
      state = wait(state, 1);
      peak = Math.max(peak, state.avatars.p1.h);
    }
    expect(peak).toBeGreaterThan(6);
    expect(peak).toBeLessThan(7.5);
    expect(state.avatars.p1.h).toBe(0);
  });

  it("stays inside the end lines", () => {
    let state = withAvatar(fresh(), "p1", { x: 8 });
    state = wait(hop(state, "p1", -1), 33);
    expect(state.avatars.p1.x).toBe(6);
    state = withAvatar(fresh(), "p2", { x: 152 });
    state = wait(hop(state, "p2", -1), 33);
    expect(state.avatars.p2.x).toBe(154);
  });

  it("swings the leg through 110 degrees over 0.35 s, then lowers it", () => {
    const a0 = startHop(standing(50), 1, 1);
    expect(legAngle(a0)).toBe(0);
    let a = a0;
    for (let i = 0; i < 21; i += 1) a = stepAvatar(a);
    expect(legAngle(a)).toBeCloseTo(110, 6);
    for (let i = 0; i < 12; i += 1) a = stepAvatar(a);
    expect(legAngle(a)).toBe(0);
    expect(legAngle(standing(50))).toBe(0);
  });

  it("puts the foot on the ground when hanging and forward and up at full swing", () => {
    const hanging = partsOf(standing(50), 1);
    expect(hanging.foot).toEqual({ x: 50, y: 0 });
    let a = startHop(standing(50), 1, 1);
    for (let i = 0; i < 21; i += 1) a = stepAvatar(a);
    const swung = partsOf(a, 1);
    expect(swung.foot.x).toBeGreaterThan(a.x + 10);
    expect(swung.foot.y).toBeGreaterThan(swung.hip.y);
    expect(partsOf(a, -1).foot.x).toBeLessThan(a.x - 10);
  });
});

describe("62 rag kick: hits", () => {
  it("a swinging leg kicks a ball in front of it along the swing", () => {
    let state = clear(fresh());
    state = withAvatar(state, "p1", { x: 50 });
    state = withBall(state, { x: 60, y: 4.5 });
    state = wait(hop(state, "p1", 1), 14);
    expect(state.ball.vx).toBeGreaterThan(30);
    expect(state.ball.x).toBeGreaterThan(60);
    expect(state.avatars.p1.cool.leg).toBeGreaterThanOrEqual(0);
  });

  it("a leg that meets the ball later in the swing lofts it", () => {
    let low = withBall(withAvatar(clear(fresh()), "p1", { x: 50 }), { x: 60, y: 4.5 });
    let high = withBall(withAvatar(clear(fresh()), "p1", { x: 50 }), { x: 51, y: 18 });
    low = wait(hop(low, "p1", 1), 20);
    high = wait(hop(high, "p1", 1), 20);
    expect(Math.max(low.ball.vy, 0)).toBeLessThan(80);
    expect(Math.max(high.ball.y, high.ball.vy)).toBeGreaterThan(5);
  });

  it("a head pops a falling ball up and forward at 55 units per second", () => {
    let state = withAvatar(clear(fresh()), "p1", { x: 50 });
    state = withBall(state, { x: 50, y: 33, vy: -10 });
    const before = state.ball;
    expect(contactOf(state.avatars.p1, 1, { ...before, y: 29.5 })?.part).toBe("head");
    state = wait(state, 8);
    expect(state.ball.vy).toBeGreaterThan(20);
    expect(state.ball.vx).toBeGreaterThan(5);
  });

  it("the body and a hanging leg push the ball straight away at 45 units per second", () => {
    let state = withAvatar(clear(fresh()), "p1", { x: 50 });
    state = withBall(state, { x: 58, y: 15, vx: -30 });
    state = wait(state, 6);
    expect(state.ball.vx).toBeGreaterThan(20);
    let leg = withAvatar(clear(fresh()), "p1", { x: 50 });
    leg = withBall(leg, { x: 55, y: 5, vx: -20 });
    leg = wait(leg, 6);
    expect(leg.ball.vx).toBeGreaterThan(10);
  });

  it("lets a seeded coin pick whose touch counts when both seats touch the ball on one step", () => {
    const pushes = new Set<string>();
    for (let seed = 0; seed < 30; seed += 1) {
      let state = withAvatar(withAvatar(fresh(), "p1", { x: 75 }), "p2", { x: 85 });
      state = withBall(state, { x: 80, y: 15 });
      state = wait(state, 1, seed);
      pushes.add(state.ball.vx > 0 ? "p1" : "p2");
    }
    expect(pushes).toEqual(new Set(["p1", "p2"]));
  });

  it("a part cannot hit again for 0.2 s", () => {
    const ball = { x: 52, y: 15, vx: 0, vy: 0 };
    const a = standing(50);
    const first = contactOf(a, 1, ball);
    expect(first?.part).toBe("leg");
    const legCooled = cooledAfter(a, first as NonNullable<typeof first>);
    expect(legCooled.cool.leg).toBe(12);
    const second = contactOf(legCooled, 1, ball);
    expect(second?.part).toBe("body");
    const both = cooledAfter(legCooled, second as NonNullable<typeof second>);
    expect(contactOf(both, 1, ball)).toBeNull();
    let later = both;
    for (let i = 0; i < 12; i += 1) later = stepAvatar(later);
    expect(later.cool).toEqual({ leg: 0, body: 0, head: 0 });
    expect(contactOf(later, 1, ball)?.part).toBe("leg");
  });

  it("a part that hits starts its cool-down in the real round", () => {
    let state = withAvatar(clear(fresh()), "p1", { x: 50 });
    state = withBall(state, { x: 58, y: 15, vx: -30 });
    state = wait(state, 6);
    expect(Object.values(state.avatars.p1.cool).some((c) => c > 0)).toBe(true);
  });

  it("the ball drops, bounces on the ground and rolls to a stop", () => {
    let state = clear(fresh());
    state = withBall(state, { x: 80, y: 35 });
    const landed = wait(state, 64);
    expect(landed.ball.y).toBeLessThan(10);
    expect(landed.ball.vy).toBeGreaterThan(5);
    const rest = wait(state, 900);
    expect(rest.ball.y).toBeCloseTo(4, 1);
    expect(Math.abs(rest.ball.vx)).toBeLessThan(0.5);
  });

  it("a low ball is turned back by the end wall; a high one scores", () => {
    const low = wait(withBall(clear(fresh()), { x: 150, y: 8, vx: 90 }), 40);
    expect(low.result).toBeNull();
    expect(low.ball.vx).toBeLessThan(0);
    const high = wait(withBall(clear(fresh()), { x: 150, y: 40, vx: 90 }), 40);
    expect(high.result).toBe("p1");
  });
});

describe("62 rag kick: goals and the clock", () => {
  it("scores for seat 1 over seat 2's end, and for seat 2 over seat 1's end", () => {
    const right = wait(withBall(clear(fresh()), { x: 150, y: 40, vx: 90 }), 30);
    expect(right.result).toBe("p1");
    expect(core.outcome(right)).toEqual({ winner: "p1" });
    expect(core.score?.(right)).toEqual({ p1: 1, p2: 0 });
    const left = wait(withBall(clear(fresh()), { x: 10, y: 40, vx: -90 }), 30);
    expect(left.result).toBe("p2");
    expect(core.score?.(left)).toEqual({ p1: 0, p2: 1 });
    expect(core.actor(left)).toBeNull();
  });

  it("an own goal scores for the rival whoever kicked it", () => {
    expect(goalOf({ x: -1, y: 20, vx: 0, vy: 0 })).toBe("p2");
    expect(goalOf({ x: 161, y: 20, vx: 0, vy: 0 })).toBe("p1");
    expect(goalOf({ x: 161, y: 17, vx: 0, vy: 0 })).toBeNull();
    expect(goalOf({ x: 80, y: 60, vx: 0, vy: 0 })).toBeNull();
  });

  it("freezes after the goal and refuses further hops", () => {
    const done = wait(withBall(clear(fresh()), { x: 150, y: 40, vx: 90 }), 30);
    expect(wait(done, 10)).toEqual(done);
    expect(core.isLegal(done, "p1", { type: "hop", dir: 1 })).toBe(false);
  });

  it("a round with no goal in 40 seconds is drawn", () => {
    const idle = withBall(clear(fresh()), { x: 80, y: 4 });
    const before = wait({ ...idle, tick: ROUND_TICKS - 1 }, 1);
    expect(before.result).toBe("draw");
    expect(core.outcome(before)).toEqual({ winner: "draw" });
    expect(wait({ ...idle, tick: ROUND_TICKS - 2 }, 1).result).toBeNull();
  });
});

describe("62 rag kick: the view", () => {
  it("shows seat 1 the field as it is and seat 2 the field mirrored so it also plays toward +x", () => {
    let state = withBall(fresh(), { x: 100, y: 30, vx: -20, vy: 5 });
    state = hop(state, "p2", 1);
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.ball).toEqual(state.ball);
    expect(two.ball).toEqual({ x: 60, y: 30, vx: 20, vy: 5 });
    expect(two.me.x).toBeCloseTo(50, 6);
    expect(two.me.wdir).toBe(1);
    expect(two.me.canHop).toBe(false);
    expect(two.rival.x).toBe(50);
    expect(one.rival.x).toBeCloseTo(50, 6);
    expect(one).toMatchObject({ you: "p1", result: null, left: ROUND_TICKS });
    expect(one.me.canHop).toBe(true);
  });

  it("carries the leg angle and whether it is swinging", () => {
    const state = wait(hop(fresh(), "p1"), 10);
    const me = core.view(state, "p1").me;
    expect(me.swinging).toBe(true);
    expect(me.leg).toBeCloseTo((110 * 10) / 21, 6);
    expect(core.view(wait(state, 20), "p1").me.swinging).toBe(false);
  });

  it("lists the legal hops", () => {
    const state = fresh();
    expect(core.legalActions?.(state, "p1")).toEqual([
      { type: "hop", dir: 1 },
      { type: "hop", dir: -1 },
    ]);
    expect(core.legalActions?.(hop(state, "p1"), "p1")).toEqual([]);
  });
});

describe("62 rag kick: determinism", () => {
  it("plays the same round from the same seed and inputs", () => {
    const play = () => {
      let state = fresh(11);
      const ctx = { rng: makeRng(5) };
      for (let i = 0; i < 600; i += 1) {
        if (i % 40 === 0 && core.isLegal(state, "p1", { type: "hop", dir: 1 }))
          state = send(state, "p1", { type: "hop", dir: 1 });
        if (i % 55 === 0 && core.isLegal(state, "p2", { type: "hop", dir: -1 }))
          state = send(state, "p2", { type: "hop", dir: 1 });
        state = core.step?.(state, ctx) ?? state;
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});

describe("62 rag kick: a fair start", () => {
  const init = (seed: number, firstSeat: "p1" | "p2") =>
    core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

  it("tosses a seeded coin for the starting edge, whichever seat the round names first", () => {
    const edges = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const s = init(seed, "p1");
      expect(init(seed, "p2")).toEqual(s);
      edges.add(s.ball.vx < 0 ? "p1" : "p2");
    }
    expect(edges).toEqual(new Set(["p1", "p2"]));
  });
});
