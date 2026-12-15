import { describe, expect, it } from "vitest";
import {
  FISH_R,
  GUARD_TICKS,
  LATERAL_PER_TICK,
  START_GAP,
  STUN_TICKS,
  VIEW_ROWS,
} from "./constants";
import { fresh, rowAt, send, steerTo, wait, withFish, withRows } from "./helpers.testkit";
import { core, metadata, wallSpeedAt } from "./index";
import { touchesRow } from "./rules";

describe("54 fish dash: setup", () => {
  it("starts both fish in the middle with the wall 40 units behind and nobody out", () => {
    const state = fresh();
    expect(state.fish.p1).toEqual(state.fish.p2);
    expect(state.fish.p1.x).toBe(50);
    expect(state.fish.p1.gap).toBe(START_GAP);
    expect(state.result).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("describes the match: first to 2 rounds, at most 3, real time", () => {
    expect(core.id).toBe("54-fish-dash");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(metadata).toEqual({
      id: 54,
      slug: "fish-dash",
      name: "Fish Dash",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.bot).toBeDefined();
  });

  it("is deterministic: the same seed gives the same round and the same swim", () => {
    expect(fresh(5)).toEqual(fresh(5));
    expect(fresh(5).rows).not.toEqual(fresh(6).rows);
    expect(wait(steerTo(fresh(5), "p1", 20), 400)).toEqual(wait(steerTo(fresh(5), "p1", 20), 400));
  });

  it("gives both seats the same coral", () => {
    const view1 = core.view(fresh(3), "p1");
    const view2 = core.view(fresh(3), "p2");
    expect(view1.rows).toEqual(view2.rows);
  });
});

describe("54 fish dash: steering", () => {
  it("sets the target, clamped to the lane, and keeps it", () => {
    const state = fresh();
    expect(steerTo(state, "p1", 20).fish.p1.target).toBe(20);
    expect(steerTo(state, "p1", 250).fish.p1.target).toBe(100);
    expect(steerTo(state, "p2", -30).fish.p2.target).toBe(0);
    expect(steerTo(state, "p1", 20).fish.p2.target).toBe(50);
    expect(state.fish.p1.target).toBe(50);
    expect(wait(steerTo(state, "p1", 20), 120).fish.p1.target).toBe(20);
  });

  it("glides sideways at the speed cap and stops on the target", () => {
    const state = wait(steerTo(withRows([]), "p1", 0), 10);
    expect(state.fish.p1.x).toBeCloseTo(50 - 10 * LATERAL_PER_TICK, 6);
    const far = wait(steerTo(withRows([]), "p1", 0), 100);
    expect(far.fish.p1.x).toBe(FISH_R);
    const near = wait(steerTo(withRows([]), "p2", 53), 5);
    expect(near.fish.p2.x).toBe(53);
  });

  it("rejects input that is not a finite steer for the sending seat", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "steer", x: 10 })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "steer", seat: "p1", x: 10 })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "steer", seat: "p2", x: 10 })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "steer", x: Number.NaN })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "steer", x: Number.POSITIVE_INFINITY })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", x: "3" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "release" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", seat: "p3", x: 1 } as never)).toBe(false);
    expect(() => steerTo(state, "p1", Number.NaN)).toThrow(/cannot steer/);
    expect(() => send(state, "p1", { type: "steer", seat: "p2", x: 10 })).toThrow(
      /p1 cannot steer/,
    );
  });

  it("does not change the state it is given", () => {
    const state = fresh();
    const copy = structuredClone(state);
    steerTo(state, "p1", 10);
    wait(state, 5);
    expect(state).toEqual(copy);
  });
});

describe("54 fish dash: the wall of chasers", () => {
  it("speeds up by 0.4 units a second each second", () => {
    expect(wallSpeedAt(0)).toBe(56);
    expect(wallSpeedAt(600)).toBeCloseTo(60, 9);
  });

  it("catches a clean swim after about 27 s, and both clean swims on the same step (a draw)", () => {
    const state = wait(withRows([]), 3000);
    expect(state.result).toBe("draw");
    expect(state.tick).toBeGreaterThan(26.5 * 60);
    expect(state.tick).toBeLessThan(28 * 60);
    expect(state.fish.p1.caughtAt).toBe(state.tick);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("closes the gap as 40 + 4t - 0.2t^2", () => {
    const state = wait(withRows([]), 600);
    expect(state.fish.p1.gap).toBeCloseTo(40 + 4 * 10 - 0.2 * 100, 0);
  });

  it("measures the distance swum in metres", () => {
    const state = wait(withRows([]), 60);
    expect(state.fish.p1.distance).toBeCloseTo(60, 6);
    expect(core.score?.(state)).toEqual({
      p1: state.fish.p1.distance * 0.1,
      p2: state.fish.p2.distance * 0.1,
    });
  });
});

describe("54 fish dash: coral", () => {
  const block = [rowAt(0, 30, [[40, 60]])];

  it("stuns a fish that swims into a block: 12 units a second for 0.7 s", () => {
    let state = wait(withRows(block), 20);
    expect(state.fish.p1.hits).toBe(0);
    state = wait(state, 20);
    const hit = state.fish.p1;
    expect(hit.hits).toBe(1);
    expect(hit.stun).toBeGreaterThan(0);
    expect(hit.stun).toBeLessThanOrEqual(STUN_TICKS);
    const before = hit.distance;
    state = wait(state, 10);
    expect(state.fish.p1.distance - before).toBeCloseTo((10 * 12) / 60, 6);
    state = wait(state, STUN_TICKS);
    expect(state.fish.p1.stun).toBe(0);
  });

  it("stuns once per row and costs about 34 units of gap", () => {
    const clean = wait(withRows(block), 200);
    const state = wait(withFish(withRows(block), "p2", { x: 5, target: 5 }), 200);
    expect(clean.fish.p1.hits).toBe(1);
    expect(state.fish.p2.hits).toBe(0);
    expect(state.fish.p2.gap - clean.fish.p1.gap).toBeCloseTo(33.6, 0);
  });

  it("lets a fish pass in the gap and counts no hit", () => {
    const state = wait(withFish(withRows(block), "p1", { x: 20, target: 20 }), 200);
    expect(state.fish.p1.hits).toBe(0);
    expect(state.fish.p1.cursor).toBe(1);
  });

  it("ends the round on the first catch: the survivor wins, a stunned fish dies first", () => {
    const state = wait(withFish(withRows(block), "p2", { x: 5, target: 5 }), 3000);
    expect(state.result).toBe("p2");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(state.fish.p1.caughtAt).toBe(state.tick);
    expect(state.fish.p2.caughtAt).toBeNull();
    expect(core.actor(state)).toBeNull();
  });

  it("gives the round to seat 1 when seat 2 is the one that gets caught", () => {
    const state = wait(withFish(withRows(block), "p1", { x: 5, target: 5 }), 3000);
    expect(state.result).toBe("p1");
  });

  it("tests a fish against the block shapes", () => {
    const row = rowAt(0, 100, [[40, 60]]);
    expect(touchesRow(row, 50, 100)).toBe(true);
    expect(touchesRow(row, 50, 100 - 7.9)).toBe(true);
    expect(touchesRow(row, 50, 100 - 8.1)).toBe(false);
    expect(touchesRow(row, 40 - 3.9, 100)).toBe(true);
    expect(touchesRow(row, 40 - 4.1, 100)).toBe(false);
    expect(touchesRow(row, 20, 100)).toBe(false);
  });
});

describe("54 fish dash: ending a round", () => {
  it("freezes once decided: no more steps, no more input", () => {
    const done = wait(withRows([]), 3000);
    expect(core.step?.(done, { rng: { next: () => 0 } as never })).toBe(done);
    expect(core.isLegal(done, "p1", { type: "steer", x: 10 })).toBe(false);
    expect(() => steerTo(done, "p1", 10)).toThrow();
  });

  it("does not let a caught fish steer", () => {
    const state = { ...withFish(fresh(), "p1", { caughtAt: 5 }) };
    expect(core.isLegal(state, "p1", { type: "steer", x: 1 })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "steer", x: 1 })).toBe(true);
  });

  it("decides a 60 s round on the larger gap, and draws an equal one", () => {
    const base = withRows([]);
    const at = (g1: number, g2: number) =>
      wait(
        {
          ...withFish(withFish(base, "p1", { gap: g1 }), "p2", { gap: g2 }),
          tick: GUARD_TICKS - 1,
        },
        1,
      );
    expect(at(1000, 900).result).toBe("p1");
    expect(at(900, 1000).result).toBe("p2");
    expect(at(1000, 1000).result).toBe("draw");
  });

  it("is still running one step before the guard", () => {
    const state = {
      ...withFish(withFish(withRows([]), "p1", { gap: 1000 }), "p2", { gap: 1000 }),
      tick: GUARD_TICKS - 2,
    };
    expect(wait(state, 1).result).toBeNull();
  });
});

describe("54 fish dash: view", () => {
  it("shows the next 10 rows nearest first, relative to the fish, and both free spans", () => {
    const state = wait(fresh(), 30);
    const view = core.view(state, "p1");
    expect(view.rows).toHaveLength(VIEW_ROWS);
    expect(view.rows[0]?.ahead).toBeCloseTo((state.rows[0]?.y ?? 0) - state.fish.p1.distance, 9);
    expect(view.rows[0]?.free).toEqual(state.rows[0]?.free);
    for (let i = 1; i < view.rows.length; i += 1) {
      expect(view.rows[i]?.ahead).toBeGreaterThan(view.rows[i - 1]?.ahead ?? 0);
    }
  });

  it("drops rows behind the fish", () => {
    const rows = [rowAt(0, 30, [[0, 12]]), rowAt(1, 200, [[0, 12]])];
    const state = wait(withRows(rows), 120);
    expect(core.view(state, "p1").rows.map((r) => r.id)).toEqual([1]);
  });

  it("shows the rival's distance, gap and alive flag", () => {
    const state = wait(withFish(withRows([]), "p2", { caughtAt: 3, distance: 77, gap: -1 }), 0);
    const view = core.view(state, "p1");
    expect(view.rival).toEqual({ distance: 77, gap: -1, alive: false });
    expect(view.alive).toBe(true);
    expect(view.wallSpeed).toBe(wallSpeedAt(state.tick));
    expect(view.you).toBe("p1");
    expect(core.view(state, "p2").alive).toBe(false);
    expect(core.view(state, "p2").rival.alive).toBe(true);
    expect(core.view(state, "p2").rival.distance).toBe(0);
  });
});
