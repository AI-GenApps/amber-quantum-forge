import { describe, expect, it } from "vitest";
import { flip, fresh, makeRng, wait, withRunner, withZones, zone } from "./helpers.testkit";
import {
  canFlip,
  core,
  FLIP_TICKS,
  POINTS_PER_METRE,
  RECOVER_TICKS,
  ROUND_CAP_TICKS,
  SIGHT,
  speedAtTick,
} from "./index";

/** A wall-0 zone 300 pt in, which a runner clinging to wall 0 meets after about 1.1 s. */
const ahead = () => withZones([zone({ wall: 0, start: 300, end: 420 })]);

describe("21 flip runner: running", () => {
  it("starts both runners on the left wall at distance 0, in the same corridor", () => {
    const state = fresh();
    expect(state.runners.p1).toEqual(state.runners.p2);
    expect(state.runners.p1.wall).toBe(0);
    expect(state.distance).toBe(0);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.view(state, "p1").zones).toEqual(core.view(state, "p1").zones);
  });

  it("scrolls at 240 pt/s and faster after 10 s", () => {
    const state = withZones([]);
    expect(wait(state, 60).distance).toBeCloseTo(240);
    const later = wait(state, 660);
    expect(later.distance).toBeGreaterThan(2400 + 240 * 1.06 * 0.9);
    expect(core.score?.(wait(state, 60))).toEqual({ p1: 6, p2: 6 });
    expect(POINTS_PER_METRE).toBe(40);
  });

  it("is a draw replay when both runners are still running after 60 s", () => {
    const state = withZones([]);
    const capped = wait(state, ROUND_CAP_TICKS);
    expect(core.outcome(capped)).toEqual({ winner: "draw" });
    expect(wait(state, ROUND_CAP_TICKS - 1).result).toBeNull();
    expect(wait(capped, 5)).toBe(capped);
  });
});

describe("21 flip runner: flipping", () => {
  it("crosses in 11 steps (0.18 s), lands on the other wall and recovers for 6 steps", () => {
    const state = withZones([]);
    const flying = flip(state, "p1");
    expect(flying.runners.p1).toMatchObject({ wall: 1, air: FLIP_TICKS, flipAt: 0 });
    expect(canFlip(flying.runners.p1)).toBe(false);
    expect(flying.runners.p2.wall).toBe(0);
    const almost = wait(flying, FLIP_TICKS - 1);
    expect(almost.runners.p1.air).toBe(1);
    const landed = wait(flying, FLIP_TICKS);
    expect(landed.runners.p1).toMatchObject({ wall: 1, air: 0, cool: RECOVER_TICKS });
    expect(canFlip(landed.runners.p1)).toBe(false);
    expect(canFlip(wait(landed, RECOVER_TICKS - 1).runners.p1)).toBe(false);
    const ready = wait(landed, RECOVER_TICKS);
    expect(canFlip(ready.runners.p1)).toBe(true);
    expect(flip(ready, "p1").runners.p1.wall).toBe(0);
  });

  it("ignores a tap in flight, in recovery, from a runner that is out and after the round", () => {
    const state = withZones([]);
    const flying = flip(state, "p1");
    const check = (s: typeof state, legal: boolean) =>
      expect(core.isLegal(s, "p1", { type: "flip" })).toBe(legal);
    check(flying, false);
    check(wait(flying, 5), false);
    check(wait(flying, FLIP_TICKS + 2), false);
    check(wait(flying, FLIP_TICKS + RECOVER_TICKS), true);
    expect(() => flip(flying, "p1")).toThrow(/cannot flip/);
    check(withRunner(state, "p1", { alive: false }), false);
    check({ ...state, result: "p2" }, false);
    expect(core.isLegal(state, "p2", { type: "flip" })).toBe(true);
  });

  it("rejects other actions and unknown seats", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "jump" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", undefined as never)).toBe(false);
    expect(core.isLegal(state, "p9" as never, { type: "flip" })).toBe(false);
  });

  it("does not change the state it is given", () => {
    const state = ahead();
    const copy = JSON.stringify(state);
    flip(state, "p1");
    wait(state, 20);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("21 flip runner: hits and results", () => {
  it("knocks a runner out when a zone reaches its wall, and the other one wins", () => {
    const state = ahead();
    const moved = flip(state, "p2");
    const result = wait(moved, 80);
    expect(result.runners.p1.alive).toBe(false);
    expect(result.runners.p2.alive).toBe(true);
    expect(result.result).toBe("p2");
    expect(core.outcome(result)).toEqual({ winner: "p2" });
    // p1 was hit when its front touched the zone: distance 300 - 40 plus a step.
    expect(result.runners.p1.diedDistance).toBeGreaterThan(260);
    expect(result.runners.p1.diedDistance).toBeLessThan(270);
    expect(result.runners.p1.diedAt).toBe(result.tick);
    expect(core.view(result, "p1").alive).toBe(false);
    expect(core.view(result, "p2").rival.alive).toBe(false);
  });

  it("gives the win to p1 when p2 is the one hit", () => {
    const state = withZones([zone({ wall: 1, start: 300, end: 420 })]);
    const result = wait(flip(state, "p2"), 80);
    expect(result.runners.p2.alive).toBe(false);
    expect(result.result).toBe("p1");
    expect(core.outcome(result)).toEqual({ winner: "p1" });
  });

  it("is a drawn replay when both are knocked out on the same step", () => {
    const result = wait(ahead(), 80);
    expect(result.result).toBe("draw");
    expect(core.outcome(result)).toEqual({ winner: "draw" });
  });

  /** The runner on wall 0 flips towards a wall 1 zone starting at 300, with its front `gap` pt short of it. */
  const flipTowards = (gap: number) => {
    let state = withZones([zone({ wall: 1, start: 300, end: 420 })]);
    while (state.distance + 40 < 300 - gap) state = wait(state, 1);
    return flip(state, "p1");
  };

  it("is safe to flip in time and lands clear of the zone", () => {
    // 80 pt short, the flight covers about 44 pt: it lands before the zone and then clings on.
    const done = wait(flipTowards(80), 11);
    expect(done.runners.p1.alive).toBe(true);
    expect(done.runners.p1.wall).toBe(1);
  });

  it("is hit when the landing step falls inside the zone", () => {
    const flying = flipTowards(20);
    const done = wait(flying, 40);
    expect(done.runners.p1.alive).toBe(false);
    expect(done.runners.p1.diedAt).toBe(flying.tick + FLIP_TICKS);
  });

  it("cannot be hurt in flight even across a zone", () => {
    // Zone on wall 1 right where the runner flies over; it lands after the zone ends.
    const state = withZones([zone({ wall: 1, start: 20, end: 100 })]);
    const flown = wait(flip(state, "p1"), FLIP_TICKS - 1);
    expect(flown.runners.p1.alive).toBe(true);
    expect(wait(flip(state, "p1"), FLIP_TICKS).runners.p1.alive).toBe(false);
  });

  it("also knocks a runner out of a spike zone", () => {
    const state = withZones([zone({ wall: 0, start: 300, end: 420, kind: "spike" })]);
    expect(wait(flip(state, "p2"), 80).runners.p1.alive).toBe(false);
  });
});

describe("21 flip runner: view and score", () => {
  it("lists up to 8 zones in sight, nearest first, with their distance ahead of the front", () => {
    const zones = Array.from({ length: 12 }, (_, i) =>
      zone({ id: i, wall: (i % 2) as 0 | 1, start: 140 + i * 10, end: 145 + i * 10 }),
    );
    const seen = core.view(withZones(zones), "p1").zones;
    expect(seen).toHaveLength(8);
    expect(seen[0]).toMatchObject({ id: 0, ahead: 100 });
    expect(seen.map((z) => z.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("shows only zones within sight, and keeps one the runner is inside", () => {
    const at = (start: number) =>
      core.view(withZones([zone({ wall: 0, start, end: start + 100 })]), "p1");
    expect(at(40 + SIGHT).zones[0]?.ahead).toBe(SIGHT);
    expect(at(40 + SIGHT + 1).zones).toEqual([]);
    expect(at(10).zones[0]?.ahead).toBe(-30);
    const moved = wait(withZones([zone({ wall: 1, start: 200, end: 260 })]), 40);
    expect(core.view(moved, "p1").zones[0]?.ahead).toBeCloseTo(200 - 40 - moved.distance);
  });

  it("drops a zone once it is behind the runner", () => {
    const state = wait(withZones([zone({ wall: 1, start: 100, end: 200 })]), 120);
    expect(core.view(state, "p1").zones).toEqual([]);
  });

  it("shows the seat its own state and the rival's public distance", () => {
    const state = wait(withZones([]), 30);
    const v1 = core.view(state, "p1");
    expect(v1).toMatchObject({ you: "p1", tick: 30, wall: 0, air: 0, canFlip: true, alive: true });
    expect(v1.speed).toBe(speedAtTick(30));
    expect(v1.rival).toEqual({ distance: state.distance, alive: true });
    expect(core.view(flip(state, "p2"), "p2").canFlip).toBe(false);
    expect(core.view({ ...state, result: "draw" }, "p1").canFlip).toBe(false);
    expect(core.view(state, "p2").you).toBe("p2");
  });

  it("keeps a dead runner's distance while the other counts on", () => {
    const state = withRunner(wait(withZones([]), 60), "p1", {
      alive: false,
      diedDistance: 100,
      diedAt: 10,
    });
    expect(core.score?.(state)).toEqual({ p1: 2, p2: 6 });
    expect(core.view(state, "p2").rival).toEqual({ distance: 100, alive: false });
  });
});

describe("21 flip runner: determinism", () => {
  it("plays the same round from the same seed and inputs", () => {
    const play = () => {
      let state = core.init({
        seed: 4,
        options: {},
        rng: makeRng(4),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      });
      for (let t = 0; t < 600; t += 1) {
        if (t % 40 === 0 && core.isLegal(state, "p1", { type: "flip" })) state = flip(state, "p1");
        state = wait(state, 1);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});
