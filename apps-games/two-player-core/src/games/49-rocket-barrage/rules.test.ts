import { describe, expect, it } from "vitest";
import {
  CANCEL_DISTANCE,
  COIN_DELAY,
  FLASH_TICKS,
  GUARD_TICKS,
  HEADING_LIMIT,
  HEADING_PERIOD,
  HEADING_START,
  RELOAD_TICKS,
  REPLAY_HITS,
  REPLAY_TARGET,
  ROCKET_SPEED,
  TARGET_HITS,
  WHEEL_PERIOD,
} from "./constants";
import {
  advanceRocket,
  aimDirection,
  headingAt,
  toSeat,
  toWorld,
  wheelPoint,
  wheelX,
  worldDirection,
} from "./flight";
import { arena, fresh, makeRng, play, rocketAt, wait } from "./helpers.testkit";
import { core } from "./index";
import { applyFire, headingOf, isLegalFire, reloadLeft } from "./rules";
import type { BarrageState } from "./types";

describe("rocket barrage: the clock", () => {
  it("slides each wheel on its rail along a sine: x from 20 to 80 and back every 4 seconds", () => {
    const xs = Array.from({ length: WHEEL_PERIOD }, (_, t) => wheelX(0.7, t));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(20);
    expect(Math.max(...xs)).toBeLessThanOrEqual(80);
    expect(Math.min(...xs)).toBeLessThan(20.1);
    expect(Math.max(...xs)).toBeGreaterThan(79.9);
    expect(wheelX(0.7, 3)).toBeCloseTo(wheelX(0.7, 3 + WHEEL_PERIOD));
  });

  it("sweeps the heading as a triangle wave between -50 and +50 degrees every 1.8 seconds", () => {
    expect(HEADING_PERIOD).toBe(108);
    expect(headingAt(0, 0)).toBeCloseTo(-HEADING_LIMIT);
    expect(headingAt(0, HEADING_PERIOD / 2)).toBeCloseTo(HEADING_LIMIT);
    expect(headingAt(0, HEADING_PERIOD)).toBeCloseTo(-HEADING_LIMIT);
    expect(headingAt(0, HEADING_PERIOD / 4)).toBeCloseTo(0);
    expect(headingAt(36, 36)).toBeCloseTo(-HEADING_LIMIT);
    const all = Array.from({ length: 300 }, (_, t) => headingAt(HEADING_START.p2, t));
    expect(Math.max(...all)).toBeLessThanOrEqual(HEADING_LIMIT);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(-HEADING_LIMIT);
  });

  it("turns a heading into a direction, mirrored for seat 2, and maps the two frames", () => {
    expect(aimDirection(0)).toEqual({ x: 0, y: -1 });
    expect(aimDirection(90).x).toBeCloseTo(1);
    expect(worldDirection("p1", 30)).toEqual(aimDirection(30));
    expect(worldDirection("p2", 0)).toEqual({ x: -0, y: 1 });
    expect(worldDirection("p2", 30).x).toBeLessThan(0);
    expect(toWorld("p2", { x: 10, y: 20 })).toEqual({ x: 90, y: 140 });
    expect(toSeat("p1", { x: 10, y: 20 })).toEqual({ x: 10, y: 20 });
    expect(wheelPoint("p2", 0, 0)).toEqual({ x: 50, y: 12 });
  });
});

describe("rocket barrage: flight", () => {
  it("moves a rocket 85 units a second straight along its velocity", () => {
    const next = advanceRocket(rocketAt(1, "p1", 50, 100, 0, -ROCKET_SPEED));
    expect(next?.y).toBeCloseTo(100 - 85 / 60);
  });

  it("bounces off a side wall once, then removes the rocket at the next wall", () => {
    const first = advanceRocket(rocketAt(1, "p1", 0.5, 80, -1, -1));
    expect(first).toMatchObject({ vx: 1, bounced: true });
    expect(first?.x).toBeCloseTo(0.5);
    const right = advanceRocket(rocketAt(1, "p1", 99.5, 80, 1, -1));
    expect(right).toMatchObject({ vx: -1, bounced: true });
    expect(advanceRocket(rocketAt(1, "p1", 0.5, 80, -1, -1, true))).toBeNull();
  });

  it("removes a rocket that leaves through the top or the bottom", () => {
    expect(advanceRocket(rocketAt(1, "p1", 50, 0.5, 0, -1))).toBeNull();
    expect(advanceRocket(rocketAt(1, "p2", 50, 159.5, 0, 1))).toBeNull();
  });
});

describe("rocket barrage: firing", () => {
  it("starts with both seats able to act, 0 hits and a coin at the centre", () => {
    const state = fresh(3);
    expect(core.actor(state)).toBe("both");
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    expect(state.coin).toEqual({ x: 50, y: 80 });
    expect(core.outcome(state)).toBeNull();
    expect(state.phase.p1).not.toBe(state.phase.p2);
    expect(fresh(3)).toEqual(state);
    expect(fresh(4).phase).not.toEqual(state.phase);
  });

  it("fires from the rim of the wheel along the current heading at 85 units a second", () => {
    const state = wait(arena(), 30);
    const fired = play(state, "p1");
    const rocket = fired.rockets[0];
    expect(rocket?.seat).toBe("p1");
    const heading = headingOf(state, "p1");
    const wheel = wheelPoint("p1", 0, state.tick);
    expect(rocket?.x).toBeCloseTo(wheel.x + Math.sin((heading * Math.PI) / 180) * 8);
    expect(Math.hypot(rocket?.vx ?? 0, rocket?.vy ?? 0)).toBeCloseTo(ROCKET_SPEED);
    expect(rocket?.vy).toBeLessThan(0);
  });

  it("shoots seat 2's rocket the other way", () => {
    const fired = play(arena(), "p2");
    expect(fired.rockets[0]?.vy).toBeGreaterThan(0);
  });

  it("ignores a press during the 0.8 second reload", () => {
    const fired = play(arena(), "p1");
    expect(reloadLeft(fired, "p1")).toBe(RELOAD_TICKS);
    expect(core.isLegal(fired, "p1", { type: "fire" })).toBe(false);
    expect(core.isLegal(fired, "p2", { type: "fire" })).toBe(true);
    expect(core.isLegal(wait(fired, RELOAD_TICKS - 1), "p1", { type: "fire" })).toBe(false);
    expect(core.isLegal(wait(fired, RELOAD_TICKS), "p1", { type: "fire" })).toBe(true);
  });

  it("refuses unknown actions and any action once the round is decided", () => {
    const state = arena();
    expect(isLegalFire(state, "p1", { type: "tap" } as never)).toBe(false);
    expect(isLegalFire(state, "p1", null as never)).toBe(false);
    expect(isLegalFire({ ...state, winner: "p1" }, "p2", { type: "fire" })).toBe(false);
    expect(core.legalActions?.(state, "p1")).toEqual([{ type: "fire" }]);
    expect(core.legalActions?.(play(state, "p1"), "p1")).toEqual([]);
  });

  it("does not change the state it is given", () => {
    const state = arena();
    const copy = structuredClone(state);
    play(state, "p1");
    wait(state, 20);
    applyFire(state, "p2");
    expect(state).toEqual(copy);
  });
});

describe("rocket barrage: hits", () => {
  const hitOn = (shooter: "p1" | "p2", state: BarrageState = arena()) => {
    const rival = shooter === "p1" ? "p2" : "p1";
    const wheel = wheelPoint(rival, 0, state.tick + 1);
    const rocket = rocketAt(1, shooter, wheel.x, wheel.y + (shooter === "p1" ? 2 : -2));
    return wait({ ...state, rockets: [rocket], nextId: 2 }, 1);
  };

  it("scores a hit when a rocket touches the rival wheel, removes it and flashes the wheel", () => {
    const state = hitOn("p1");
    expect(state.hits).toEqual({ p1: 1, p2: 0 });
    expect(state.rockets).toEqual([]);
    expect(core.view(state, "p2").me.flashLeft).toBe(FLASH_TICKS);
    expect(core.view(wait(state, FLASH_TICKS), "p2").me.flashLeft).toBe(0);
    expect(hitOn("p2").hits).toEqual({ p1: 0, p2: 1 });
  });

  it("does not count a rocket on its own wheel, and a miss flies on", () => {
    const own = wheelPoint("p1", 0, 1);
    const state = wait({ ...arena(), rockets: [rocketAt(1, "p1", own.x, own.y)] }, 1);
    expect(state.hits).toEqual({ p1: 0, p2: 0 });
    const far = wait({ ...arena(), rockets: [rocketAt(1, "p1", 10, 100, 0, -1)] }, 5);
    expect(far.rockets).toHaveLength(1);
  });

  it("wins for the first seat to 10 hits, counting bonus hits", () => {
    const near = { ...arena(), hits: { p1: TARGET_HITS - 1, p2: 3 } };
    const won = hitOn("p1", near);
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    expect(wait(won, 30)).toEqual(won);
    expect(core.outcome(hitOn("p2", { ...arena(), hits: { p1: 0, p2: 9 } }))).toEqual({
      winner: "p2",
    });
  });

  it("replays from 8-8 when both reach 10 on the same step, first to 9 wins", () => {
    const a = wheelPoint("p2", 0, 1);
    const b = wheelPoint("p1", 0, 1);
    const both = wait(
      {
        ...arena(),
        hits: { p1: 9, p2: 9 },
        rockets: [rocketAt(1, "p1", a.x, a.y + 2), rocketAt(2, "p2", b.x, b.y - 2)],
      },
      1,
    );
    expect(both.winner).toBeNull();
    expect(both.hits).toEqual({ p1: REPLAY_HITS, p2: REPLAY_HITS });
    expect(both.target).toBe(REPLAY_TARGET);
    const next = hitOn("p2", both);
    expect(core.outcome(next)).toEqual({ winner: "p2" });
  });

  it("ends a stalled match after 90 seconds: more hits wins, level draws", () => {
    const late = (hits: { p1: number; p2: number }) => ({
      ...arena(),
      tick: GUARD_TICKS - 1,
      hits,
    });
    expect(core.outcome(wait(late({ p1: 4, p2: 2 }), 1))).toEqual({ winner: "p1" });
    expect(core.outcome(wait(late({ p1: 1, p2: 2 }), 1))).toEqual({ winner: "p2" });
    expect(core.outcome(wait(late({ p1: 3, p2: 3 }), 1))).toEqual({ winner: "draw" });
    expect(core.outcome(wait({ ...late({ p1: 3, p2: 3 }), tick: GUARD_TICKS - 2 }, 1))).toBeNull();
  });
});

describe("rocket barrage: cancelling and the coin", () => {
  it("destroys two rockets of opposite seats that meet, with no score", () => {
    const state = wait(
      {
        ...arena(),
        rockets: [rocketAt(1, "p1", 30, 80), rocketAt(2, "p2", 30 + CANCEL_DISTANCE, 80)],
      },
      1,
    );
    expect(state.rockets).toEqual([]);
    expect(state.hits).toEqual({ p1: 0, p2: 0 });
  });

  it("lets rockets of one seat pass each other and keeps far-apart rockets", () => {
    const same = wait(
      { ...arena(), rockets: [rocketAt(1, "p1", 30, 80), rocketAt(2, "p1", 31, 80)] },
      1,
    );
    expect(same.rockets).toHaveLength(2);
    const apart = wait(
      { ...arena(), rockets: [rocketAt(1, "p1", 30, 80), rocketAt(2, "p2", 36, 80)] },
      1,
    );
    expect(apart.rockets).toHaveLength(2);
  });

  it("gives the coin and a bonus hit to the first rocket that touches it, which flies on", () => {
    const state = wait(
      {
        ...arena(),
        coin: { x: 50, y: 80 },
        rockets: [rocketAt(1, "p2", 50, 82, 0, 0.1), rocketAt(2, "p1", 50, 78, 0, -0.1)],
      },
      1,
    );
    expect(state.hits).toEqual({ p1: 0, p2: 1 });
    expect(state.coin).toBeNull();
    expect(state.rockets).toHaveLength(2);
    expect(core.view(state, "p1").coinIn).toBe(COIN_DELAY);
  });

  it("brings the coin back after 3 seconds at a seeded x between 25 and 75 on y = 80", () => {
    const taken = wait(
      { ...arena(), coin: { x: 50, y: 80 }, rockets: [rocketAt(1, "p1", 50, 80)] },
      1,
    );
    expect(taken.coin).toBeNull();
    const before = wait(taken, COIN_DELAY - 2);
    expect(before.coin).toBeNull();
    expect(wait(before, 1).coin).toBeNull();
    const back = wait(before, 2, 4);
    expect(back.coin?.y).toBe(80);
    expect(back.coin?.x).toBeGreaterThanOrEqual(25);
    expect(back.coin?.x).toBeLessThanOrEqual(75);
    expect(wait(before, 2, 4)).toEqual(back);
    expect(makeRng(1).next()).toBe(makeRng(1).next());
  });
});

describe("rocket barrage: the view", () => {
  it("puts each seat's own wheel at the bottom and the rival's at the top", () => {
    const state = wait(play(arena(), "p1"), 40);
    for (const seat of ["p1", "p2"] as const) {
      const view = core.view(state, seat);
      expect(view.me.y).toBe(148);
      expect(view.rival.y).toBe(12);
      expect(wheelX(view.me.phase, view.tick)).toBeCloseTo(view.me.x);
      expect(wheelX(view.rival.phase, view.tick)).toBeCloseTo(view.rival.x);
      expect(headingAt(view.me.headingStart, view.tick)).toBeCloseTo(view.me.heading);
    }
  });

  it("mirrors rockets and the coin for seat 2 and marks which are yours", () => {
    const state = { ...arena([rocketAt(1, "p1", 20, 100, 0.5, -1)]), coin: { x: 30, y: 80 } };
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.rockets[0]).toMatchObject({ x: 20, y: 100, vx: 0.5, vy: -1, mine: true });
    expect(two.rockets[0]).toMatchObject({ x: 80, y: 60, vx: -0.5, vy: 1, mine: false });
    expect(two.coin).toEqual({ x: 70, y: 80 });
    expect(one.coin).toEqual({ x: 30, y: 80 });
    expect(core.view(arena(), "p1").coin).toBeNull();
    expect(one.hits).toEqual({ p1: 0, p2: 0 });
    expect(one.target).toBe(TARGET_HITS);
  });

  it("gives the same match for the same seed and inputs", () => {
    const run = () => wait(play(wait(fresh(7), 50), "p2"), 400, 3);
    expect(run()).toEqual(run());
  });
});
