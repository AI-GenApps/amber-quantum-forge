import { describe, expect, it } from "vitest";
import { outward } from "./deck";
import {
  CART_RADIUS,
  clampStick,
  bumperArenaCore as core,
  DECK_MIN_LENGTH,
  DECK_MIN_WIDTH,
  deckAt,
  edgeDistance,
  FALL_TICKS,
  meta,
  onDeck,
  ROUND_TICKS,
  STUN_TICKS,
} from "./index";
import { collide, nearerCentre } from "./sim";
import { fresh, place, send, wait } from "./testkit";

const cartAt = (x: number, y: number, vx = 0, vy = 0) => ({ x, y, vx, vy });

describe("104 Bumper Arena setup", () => {
  it("has the catalog metadata and a realtime core with a best-of-3 match", () => {
    expect(core.id).toBe("104-bumper-arena");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(meta).toMatchObject({ id: 104, slug: "bumper-arena", arch: "RP", hasBot: true });
    expect(meta.minTouchPoints).toBe(2);
  });

  it("starts both carts on the deck, seat 1 at the bottom and seat 2 at the top", () => {
    const state = fresh();
    expect(state.carts.p1).toMatchObject({ x: 50, y: 120 });
    expect(state.carts.p2).toMatchObject({ x: 50, y: 40 });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
  });

  it("shows each seat its own cart at the bottom of its own frame", () => {
    const state = fresh();
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.own).toMatchObject({ x: 50, y: 120 });
    expect(one.rival).toMatchObject({ x: 50, y: 40 });
    expect(two.own).toMatchObject({ x: 50, y: 120 });
    expect(two.rival).toMatchObject({ x: 50, y: 40 });
    expect(two.you).toBe("p2");
  });

  it("turns velocity and position into the seat's frame", () => {
    const state = place(fresh(), "p2", { x: 30, y: 50, vx: 5, vy: -3 });
    const view = core.view(state, "p2");
    expect(view.own).toMatchObject({ x: 70, y: 110, vx: -5, vy: 3 });
    expect(core.view(state, "p1").rival).toMatchObject({ x: 30, y: 50, vx: 5, vy: -3 });
  });
});

describe("104 Bumper Arena steering", () => {
  it("moves seat 1 up the screen when its stick goes up", () => {
    const state = wait(send(fresh(), "p1", { type: "steer", x: 0, y: -1 }), 30);
    expect(state.carts.p1.y).toBeLessThan(120);
    expect(state.carts.p1.vy).toBeLessThan(0);
  });

  it("moves seat 2 toward the middle of the deck when its own stick goes up", () => {
    const state = wait(send(fresh(), "p2", { type: "steer", x: 0, y: -1 }), 30);
    expect(state.carts.p2.y).toBeGreaterThan(40);
  });

  it("reads seat 2's left as its own left", () => {
    const state = wait(send(fresh(), "p2", { type: "steer", x: -1, y: 0 }), 20);
    expect(state.carts.p2.x).toBeGreaterThan(50);
  });

  it("accelerates at the limit and never beats the top speed by steering alone", () => {
    const state = wait(send(fresh(), "p1", { type: "steer", x: 1, y: 0 }), 20);
    const speed = Math.hypot(state.carts.p1.vx, state.carts.p1.vy);
    expect(speed).toBeGreaterThan(15);
    expect(speed).toBeLessThanOrEqual(40);
    const later = wait(state, 30);
    expect(Math.hypot(later.carts.p1.vx, later.carts.p1.vy)).toBeLessThanOrEqual(40);
  });

  it("clamps an over-long stick to full deflection", () => {
    expect(clampStick(3, 4).x).toBeCloseTo(Math.SQRT1_2);
    expect(clampStick(0.6, 0.8).y).toBeCloseTo(0.8);
    expect(clampStick(-5, 0)).toEqual({ x: -1, y: 0 });
    expect(clampStick(0.3, 0.2)).toEqual({ x: 0.3, y: 0.2 });
    const state = send(fresh(), "p1", { type: "steer", x: 9, y: 9 });
    expect(Math.hypot(state.carts.p1.sx, state.carts.p1.sy)).toBeCloseTo(1);
  });

  it("glides to a stop after a release", () => {
    const moving = wait(send(fresh(), "p1", { type: "steer", x: 1, y: 0 }), 30);
    const released = wait(send(moving, "p1", { type: "release" }), 60);
    expect(released.carts.p1.sx).toBe(0);
    expect(Math.hypot(released.carts.p1.vx, released.carts.p1.vy)).toBeLessThan(1);
  });

  it("does not mutate the state it is given", () => {
    const state = fresh();
    const before = JSON.stringify(state);
    send(state, "p1", { type: "steer", x: 1, y: 0 });
    wait(state, 5);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("104 Bumper Arena illegal inputs", () => {
  const state = fresh();
  it.each([
    ["not a number", { type: "steer", x: Number.NaN, y: 0 }],
    ["infinite", { type: "steer", x: 0, y: Number.POSITIVE_INFINITY }],
    ["unknown type", { type: "turbo" }],
    ["missing action", undefined],
  ])("refuses %s", (_name, action) => {
    expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(() => send(state, "p1", action as never)).toThrow(/refuse/);
  });

  it("refuses an unknown seat and accepts both real seats", () => {
    expect(core.isLegal(state, "p3" as never, { type: "release" })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", x: 0, y: 1 })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "release" })).toBe(true);
  });

  it("refuses input once the round is decided and has no actor", () => {
    const over = wait(place(fresh(), "p2", { x: 5, y: 5 }), FALL_TICKS + 2);
    expect(core.outcome(over)).not.toBeNull();
    expect(core.actor(over)).toBeNull();
    expect(core.isLegal(over, "p1", { type: "release" })).toBe(false);
  });

  it("ignores a stick that arrives after the cart fell", () => {
    const fell = wait(place(fresh(), "p2", { x: 5, y: 5 }), 2);
    expect(send(fell, "p2", { type: "steer", x: 1, y: 0 })).toBe(fell);
  });
});

describe("104 Bumper Arena deck", () => {
  it("is a rounded rectangle 70 by 120 that the squeeze shrinks to 40 by 90", () => {
    expect(deckAt(0)).toMatchObject({ x: 50, y: 80, hx: 35, hy: 60, corner: 12 });
    expect(deckAt(12 * 60)).toMatchObject({ hx: 35, hy: 60 });
    expect(deckAt(17 * 60)).toMatchObject({ hx: 30, hy: 55 });
    expect(deckAt(100000)).toMatchObject({ hx: DECK_MIN_WIDTH / 2, hy: DECK_MIN_LENGTH / 2 });
  });

  it("tells inside from outside, including the rounded corners", () => {
    const deck = deckAt(0);
    expect(onDeck(deck, 50, 80)).toBe(true);
    expect(onDeck(deck, 84, 80)).toBe(true);
    expect(onDeck(deck, 86, 80)).toBe(false);
    expect(onDeck(deck, 50, 141)).toBe(false);
    // The square corner is cut away by the rounding.
    expect(onDeck(deck, 84, 139)).toBe(false);
    expect(edgeDistance(deck, 50, 80)).toBeGreaterThan(30);
    expect(edgeDistance(deck, 85, 80)).toBeCloseTo(0);
    expect(edgeDistance(deck, 90, 80)).toBeLessThan(0);
    expect(edgeDistance(deck, 100, 150)).toBeLessThan(0);
  });

  it("points outward toward the nearest edge", () => {
    const deck = deckAt(0);
    expect(outward(deck, 80, 80)).toEqual({ x: 1, y: 0 });
    expect(outward(deck, 20, 80)).toEqual({ x: -1, y: 0 });
    expect(outward(deck, 50, 130)).toEqual({ x: 0, y: 1 });
    expect(outward(deck, 50, 30)).toEqual({ x: 0, y: -1 });
    const corner = outward(deck, 80, 135);
    expect(corner.x).toBeGreaterThan(0);
    expect(corner.y).toBeGreaterThan(0);
    expect(outward(deck, 50, 80)).toEqual({ x: 1, y: 0 });
  });

  it("shrinks in play once 12 seconds have passed", () => {
    const state = wait(fresh(), 17 * 60);
    expect(core.view(state, "p1").deck.hx).toBeCloseTo(30, 0);
    expect(core.view(state, "p1").time).toBeCloseTo(17);
  });
});

describe("104 Bumper Arena bumps", () => {
  it("shoves the slower cart harder and stuns both after a hard hit", () => {
    const a = { ...fresh().carts.p1, ...cartAt(50, 80, 40, 0) };
    const b = { ...fresh().carts.p2, ...cartAt(60, 80, -10, 0) };
    const [fast, slow, bumped] = collide(a, b);
    expect(bumped).toBe(true);
    expect(fast.stun).toBe(STUN_TICKS);
    expect(slow.stun).toBe(STUN_TICKS);
    expect(fast.vx).toBeLessThan(a.vx);
    expect(slow.vx).toBeGreaterThan(0);
    // 50 units/s closing: attacker loses 47.5, the victim gains 1.3 times that.
    expect(slow.vx - b.vx).toBeCloseTo(1.3 * (fast.vx - a.vx) * -1, 5);
    expect(Math.hypot(fast.x - slow.x, fast.y - slow.y)).toBeCloseTo(2 * CART_RADIUS);
  });

  it("works the same when the other cart is the faster one", () => {
    const a = { ...fresh().carts.p1, ...cartAt(50, 80, 10, 0) };
    const b = { ...fresh().carts.p2, ...cartAt(60, 80, -40, 0) };
    const [slow, fast] = collide(a, b);
    expect(slow.vx - a.vx).toBeLessThan(0);
    expect(Math.abs(slow.vx - a.vx)).toBeGreaterThan(Math.abs(fast.vx - b.vx));
  });

  it("does not stun on a soft touch and ignores carts that are apart or parting", () => {
    const soft = collide(
      { ...fresh().carts.p1, ...cartAt(50, 80, 10, 0) },
      { ...fresh().carts.p2, ...cartAt(60, 80, 0, 0) },
    );
    expect(soft[2]).toBe(true);
    expect(soft[0].stun).toBe(0);
    const parting = collide(
      { ...fresh().carts.p1, ...cartAt(50, 80, -10, 0) },
      { ...fresh().carts.p2, ...cartAt(60, 80, 10, 0) },
    );
    expect(parting[2]).toBe(false);
    expect(parting[0].vx).toBe(-10);
    const apart = collide(fresh().carts.p1, fresh().carts.p2);
    expect(apart[2]).toBe(false);
  });

  it("separates carts that sit on the same spot", () => {
    const [a, b, bumped] = collide(
      { ...fresh().carts.p1, ...cartAt(50, 80) },
      { ...fresh().carts.p2, ...cartAt(50, 80) },
    );
    expect(bumped).toBe(false);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(2 * CART_RADIUS);
  });

  it("stuns a cart so it cannot steer for 0.2 s, then lets it steer again", () => {
    let state = place(fresh(), "p1", { ...cartAt(50, 80, 0, 0), sx: 1, sy: 0, stun: STUN_TICKS });
    state = wait(state, 5);
    expect(state.carts.p1.vx).toBe(0);
    state = wait(state, 10);
    expect(state.carts.p1.vx).toBeGreaterThan(0);
  });

  it("raises a bump event when carts meet in play", () => {
    let state = place(fresh(), "p1", cartAt(50, 80, 30, 0));
    state = place(state, "p2", cartAt(66, 80, -30, 0));
    const events: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      state = wait(state, 1);
      events.push(...state.events);
    }
    expect(events).toContain("bump");
    expect(state.carts.p1.stun).toBeGreaterThan(0);
  });
});

describe("104 Bumper Arena falling and winning", () => {
  it("makes seat 1 the winner once seat 2's cart left the deck and has drifted", () => {
    let state = place(fresh(), "p2", cartAt(5, 80, -10, 0));
    state = wait(state, 1);
    expect(state.carts.p2.fell).toBe(0);
    expect(state.events).toContain("fall");
    expect(state.verdict).toBe("p1");
    expect(core.outcome(state)).toBeNull();
    state = wait(state, FALL_TICKS - 1);
    expect(core.outcome(state)).toBeNull();
    state = wait(state, 1);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.view(state, "p2").own.fallen).toBe(true);
    expect(core.view(state, "p1").ended).toBe(true);
  });

  it("makes seat 2 the winner when seat 1 leaves the deck", () => {
    const state = wait(place(fresh(), "p1", cartAt(95, 130)), FALL_TICKS + 1);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("lets a fallen cart drift while the other keeps moving, then freezes the state", () => {
    let state = place(fresh(), "p2", cartAt(5, 80, -30, 0));
    state = wait(state, 5);
    const x = state.carts.p2.x;
    state = wait(state, 5);
    expect(state.carts.p2.x).toBeLessThan(x);
    const over = wait(state, 40);
    expect(wait(over, 3).carts).toEqual(over.carts);
  });

  it("decides by the cart nearer the centre when both leave in the same step", () => {
    let state = place(fresh(), "p1", cartAt(95, 80));
    state = place(state, "p2", cartAt(90, 80));
    state = wait(state, 1);
    expect(state.verdict).toBe("p2");
    state = place(fresh(), "p1", cartAt(90, 80));
    state = place(state, "p2", cartAt(95, 80));
    expect(wait(state, 1).verdict).toBe("p1");
  });

  it("calls it a draw when both leave within 3 units of each other", () => {
    let state = place(fresh(), "p1", cartAt(95, 80));
    state = place(state, "p2", cartAt(5, 80));
    state = wait(state, FALL_TICKS + 1);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("decides the guard by the cart nearer the centre, or a draw when level", () => {
    const early = { ...fresh(), tick: ROUND_TICKS - 1 };
    const level = wait(early, 1);
    expect(core.outcome(level)).toEqual({ winner: "draw" });
    const closer = wait(place(early, "p1", cartAt(50, 100)), 1);
    expect(core.outcome(closer)).toEqual({ winner: "p1" });
    const closer2 = wait(place(early, "p2", cartAt(50, 70)), 1);
    expect(core.outcome(closer2)).toEqual({ winner: "p2" });
  });

  it("measures nearness from the deck centre", () => {
    const state = fresh();
    expect(nearerCentre(state.carts.p1, state.carts.p2)).toBe("draw");
    expect(nearerCentre({ ...state.carts.p1, y: 90 }, state.carts.p2)).toBe("p1");
    expect(nearerCentre(state.carts.p1, { ...state.carts.p2, y: 70 })).toBe("p2");
  });

  it("scores nothing for the display (no in-round score) and keeps ending in a bounded time", () => {
    expect(core.score).toBeUndefined();
    let state = fresh();
    let steps = 0;
    while (core.outcome(state) === null && steps < ROUND_TICKS + 100) {
      state = wait(state, 1);
      steps += 1;
    }
    expect(core.outcome(state)).not.toBeNull();
    expect(steps).toBeLessThanOrEqual(ROUND_TICKS);
  });
});

describe("104 Bumper Arena determinism", () => {
  it("gives the same state for the same inputs", () => {
    const run = () => {
      let state = fresh(7);
      for (let i = 0; i < 300; i += 1) {
        const steer = (seat: "p1" | "p2", x: number) => {
          const action = { type: "steer", x, y: -1 } as const;
          if (core.isLegal(state, seat, action)) state = send(state, seat, action);
        };
        if (i % 40 === 0) steer("p1", Math.sin(i));
        if (i % 50 === 0) steer("p2", Math.cos(i));
        state = wait(state, 1);
      }
      return state;
    };
    expect(run()).toEqual(run());
  });
});
