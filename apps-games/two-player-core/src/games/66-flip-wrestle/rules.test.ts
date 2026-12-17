import { describe, expect, it } from "vitest";
import {
  CLASH_LEAN,
  CLASH_SLIDE,
  GUARD_TICKS,
  HOP_TICKS,
  MAT_W,
  RECOVER_TICKS,
  SHOVE_LEAN,
  SHOVE_SLIDE,
  START_X,
  WIND_LEVELS,
} from "./constants";
import { act, calm, fresh, hop, makeRng, until, wait, withWrestler } from "./helpers.testkit";
import { core, isFree, matAt, metadata } from "./index";
import type { FlipState } from "./types";

/** Seat 1 at x = 60 and seat 2 at x = 80: a gap of 20, one hop from contact. */
const close = (): FlipState => withWrestler(calm(), "p1", { x: 60 });

describe("66 flip wrestle: set-up", () => {
  it("has the catalog metadata and the core id", () => {
    expect(metadata).toEqual({
      id: 66,
      slug: "flip-wrestle",
      name: "Flip Wrestle",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("66-flip-wrestle");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
    expect(core.bot).toBeDefined();
  });

  it("stands the wrestlers at 40 and 80, upright and free", () => {
    const state = fresh();
    expect(state.wrestlers.p1).toMatchObject({
      x: START_X.p1,
      lean: 0,
      hop: 0,
      recover: 0,
      down: null,
    });
    expect(state.wrestlers.p2).toMatchObject({ x: START_X.p2, lean: 0 });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(isFree(state.wrestlers.p1)).toBe(true);
  });

  it("draws the wind from the seed: every strength and both directions turn up", () => {
    const levels = new Set<string>();
    const dirs = new Set<number>();
    for (let seed = 1; seed <= 60; seed += 1) {
      const { wind } = fresh(seed);
      levels.add(wind.level);
      if (wind.level !== "none") dirs.add(wind.dir);
    }
    expect([...levels].sort()).toEqual([...WIND_LEVELS].sort());
    expect([...dirs].sort()).toEqual([-1, 1]);
    expect(fresh(9).wind).toEqual(fresh(9).wind);
  });
});

describe("66 flip wrestle: inputs", () => {
  it("accepts a hop from a free seat, from either seat", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "hop" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "hop", seat: "p2" })).toBe(true);
  });

  it("refuses a hop in the air, in the recovery, from a fallen wrestler and after the round", () => {
    const state = fresh();
    const hopping = hop(state, "p1");
    expect(core.isLegal(hopping, "p1", { type: "hop" })).toBe(false);
    expect(core.isLegal(hopping, "p2", { type: "hop" })).toBe(true);
    const recovering = wait(hopping, HOP_TICKS);
    expect(recovering.wrestlers.p1.recover).toBe(RECOVER_TICKS);
    expect(core.isLegal(recovering, "p1", { type: "hop" })).toBe(false);
    expect(core.isLegal(wait(recovering, RECOVER_TICKS), "p1", { type: "hop" })).toBe(true);
    const over = { ...state, result: "p2" as const };
    expect(core.isLegal(over, "p1", { type: "hop" })).toBe(false);
    expect(core.actor(over)).toBeNull();
  });

  it("refuses another seat's name, unknown actions and unknown seats, and throws on apply", () => {
    const state = fresh();
    const bad = (action: unknown, seat: "p1" | "p2" = "p1") =>
      core.isLegal(state, seat, action as never);
    expect(bad({ type: "hop", seat: "p2" })).toBe(false);
    expect(bad({ type: "jump" })).toBe(false);
    expect(bad(null)).toBe(false);
    expect(bad("hop")).toBe(false);
    expect(bad({ type: "hop" }, "p3" as never)).toBe(false);
    expect(() => act(hop(state, "p1"), "p1", { type: "hop" })).toThrow(/p1 cannot hop now/);
  });
});

describe("66 flip wrestle: hopping", () => {
  it("moves 16 units toward the rival in 0.55 s, then recovers for 0.3 s", () => {
    const hopped = wait(hop(calm(), "p1"), HOP_TICKS);
    expect(hopped.wrestlers.p1.x).toBeCloseTo(56, 6);
    expect(hopped.wrestlers.p2.x).toBe(80);
    expect(hopped.wrestlers.p1.hop).toBe(0);
    expect(wait(hop(calm(), "p1"), 10).wrestlers.p1.hop).toBe(HOP_TICKS - 10);
    const seat2 = wait(hop(calm(), "p2"), HOP_TICKS);
    expect(seat2.wrestlers.p2.x).toBeCloseTo(64, 6);
  });

  it("stops at a gap of 12 units, whoever hops", () => {
    const one = wait(hop(close(), "p1"), HOP_TICKS);
    expect(one.wrestlers.p1.x).toBeCloseTo(68, 6);
    const both = wait(hop(hop(close(), "p1"), "p2"), HOP_TICKS - 1);
    expect(both.wrestlers.p2.x - both.wrestlers.p1.x).toBeCloseTo(12, 6);
  });

  it("lands without a shove when the gap is more than 14 units", () => {
    const state = wait(hop(calm(), "p1"), HOP_TICKS + 20);
    expect(state.wrestlers.p2.lean).toBe(0);
    expect(state.wrestlers.p1.lean).toBe(0);
    expect(state.wrestlers.p2.x).toBe(80);
  });
});

describe("66 flip wrestle: shoves and clashes", () => {
  it("shoves the rival 35 degrees back and 6 units away, and leans the shover 5 back", () => {
    const landed = wait(hop(close(), "p1"), HOP_TICKS + 5);
    expect(landed.wrestlers.p2.lean).toBe(0);
    const state = until(landed, (s) => s.wrestlers.p2.lean > 0);
    expect(state.wrestlers.p2.lean).toBeCloseTo(SHOVE_LEAN, 6);
    expect(state.wrestlers.p2.x - 80).toBeCloseTo(SHOVE_SLIDE, 6);
    expect(state.wrestlers.p1.lean).toBeCloseTo(5, 6);
    expect(state.result).toBeNull();
  });

  it("shoves seat 1 back toward smaller x when seat 2 lands first", () => {
    const state = wait(hop(withWrestler(calm(), "p2", { x: 80 }), "p2"), HOP_TICKS);
    expect(state.wrestlers.p2.x).toBeCloseTo(64, 6);
    const next = wait(
      withWrestler(hop(withWrestler(calm(), "p1", { x: 68 }), "p2"), "p2", {}),
      HOP_TICKS + 12,
    );
    expect(next.wrestlers.p1.lean).toBeGreaterThan(30);
    expect(next.wrestlers.p1.x).toBeLessThan(68);
  });

  it("clashes when both land within 0.15 s: both lean 15 back and slide 8 apart", () => {
    const state = until(hop(hop(close(), "p1"), "p2"), (s) => s.wrestlers.p1.lean > 0);
    expect(state.wrestlers.p1.lean).toBeCloseTo(CLASH_LEAN, 6);
    expect(state.wrestlers.p2.lean).toBeCloseTo(CLASH_LEAN, 6);
    const gap = state.wrestlers.p2.x - state.wrestlers.p1.x;
    expect(gap).toBeCloseTo(12 + 2 * CLASH_SLIDE, 6);
    expect(state.wrestlers.p1.x).toBeCloseTo(64 - CLASH_SLIDE, 6);
  });

  it("still clashes when the landings are 9 steps apart, and shoves separately at 10", () => {
    const apart = (offset: number) => {
      let state = hop(close(), "p1");
      state = wait(state, offset);
      state = hop(state, "p2");
      return wait(state, HOP_TICKS + 12);
    };
    const clash = apart(9);
    expect(clash.wrestlers.p1.lean).toBeLessThan(20);
    expect(clash.wrestlers.p2.lean).toBeLessThan(20);
    const separate = apart(10);
    expect(separate.wrestlers.p2.lean).toBeGreaterThan(25);
  });
});

describe("66 flip wrestle: balance", () => {
  it("settles a lean toward upright at 20 degrees a second on the mat", () => {
    const state = wait(withWrestler(calm(), "p1", { lean: 30 }), 60);
    expect(state.wrestlers.p1.lean).toBeCloseTo(10, 6);
    expect(wait(state, 60).wrestlers.p1.lean).toBe(0);
    const forward = wait(withWrestler(calm(), "p1", { lean: -30 }), 30);
    expect(forward.wrestlers.p1.lean).toBeCloseTo(-20, 6);
  });

  it("leans a hopper by the wind: back for one wrestler, forward for the other", () => {
    const windy: FlipState = { ...close(), wind: { level: "strong", dir: 1 } };
    const state = wait(hop(hop(windy, "p1"), "p2"), HOP_TICKS - 1);
    expect(state.wrestlers.p1.lean).toBeCloseTo((-9 * (HOP_TICKS - 1)) / 60, 6);
    expect(state.wrestlers.p2.lean).toBeCloseTo((9 * (HOP_TICKS - 1)) / 60, 6);
    const light = wait(hop({ ...calm(), wind: { level: "light", dir: -1 } }, "p1"), 30);
    expect(light.wrestlers.p1.lean).toBeCloseTo(2, 6);
    expect(wait({ ...calm(), wind: { level: "strong", dir: 1 } }, 60).wrestlers.p1.lean).toBe(0);
  });
});

describe("66 flip wrestle: falling and dropping", () => {
  it("is a fall beyond 80 degrees, and 80 itself is not", () => {
    const fell = wait(withWrestler(calm(), "p1", { lean: 90 }), 1);
    expect(fell.wrestlers.p1.down).toBe("fall");
    expect(fell.result).toBe("p2");
    expect(core.outcome(fell)).toEqual({ winner: "p2" });
    const ok = wait(withWrestler(calm(), "p1", { lean: 80 }), 1);
    expect(ok.result).toBeNull();
    const forward = wait(withWrestler(calm(), "p2", { lean: -95 }), 1);
    expect(forward.result).toBe("p1");
  });

  it("lands a hop on its head at 60 degrees of lean or more, and loses", () => {
    const hopper = withWrestler(calm(), "p1", { lean: 61 });
    const state = wait(hop(withWrestler(hopper, "p2", { x: 100 }), "p1"), HOP_TICKS + 2);
    // a hop in the air does not settle: the lean stays above 60 at the landing
    expect(state.wrestlers.p1.down).toBe("head");
    expect(state.result).toBe("p2");
    const safe = wait(hop(withWrestler(calm(), "p1", { lean: 59 }), "p1"), HOP_TICKS + 2);
    expect(safe.wrestlers.p1.down).toBeNull();
  });

  it("is a drop off either end of the mat", () => {
    const left = wait(withWrestler(calm(), "p1", { x: -0.5 }), 1);
    expect(left.wrestlers.p1.down).toBe("drop");
    expect(left.result).toBe("p2");
    const right = wait(withWrestler(calm(), "p2", { x: MAT_W + 0.5 }), 1);
    expect(right.result).toBe("p1");
    const shoved = wait(
      hop(withWrestler(withWrestler(calm(), "p1", { x: 106 }), "p2", { x: 118 }), "p1"),
      60,
    );
    expect(shoved.wrestlers.p2.down).toBe("drop");
  });

  it("is a drawn round when both go down in the same step", () => {
    let state = withWrestler(calm(), "p1", { lean: 90 });
    state = withWrestler(state, "p2", { x: 130 });
    state = wait(state, 1);
    expect(state.result).toBe("draw");
    expect(core.outcome(state)).toEqual({ winner: "draw" });
    expect(wait(state, 5)).toBe(state);
  });

  it("shrinks the mat from both ends after 25 s, so two idle wrestlers drop together", () => {
    expect(matAt(GUARD_TICKS)).toEqual({ left: 0, right: MAT_W });
    expect(matAt(GUARD_TICKS + 60).left).toBeCloseTo(2, 6);
    expect(matAt(GUARD_TICKS + 60).right).toBeCloseTo(MAT_W - 2, 6);
    const end = wait(calm(), GUARD_TICKS + 1500);
    expect(end.result).not.toBeNull();
    expect(end.tick).toBeGreaterThan(GUARD_TICKS + 1100);
    expect(end.tick).toBeLessThan(GUARD_TICKS + 1300);
  });
});

describe("66 flip wrestle: view and determinism", () => {
  it("shows seat 2 the mat turned: it stands on the left and the wind flips", () => {
    const state: FlipState = { ...fresh(), wind: { level: "strong", dir: 1 } };
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.me.x).toBe(40);
    expect(one.rival.x).toBe(80);
    expect(two.me.x).toBe(40);
    expect(two.rival.x).toBe(80);
    expect(one.wind).toEqual({ level: "strong", dir: 1 });
    expect(two.wind).toEqual({ level: "strong", dir: -1 });
    expect(one.windRate).toBe(9);
    expect(one.me.free).toBe(true);
    expect(one.result).toBeNull();
    const moved = withWrestler(state, "p2", { x: 70, lean: 12 });
    expect(core.view(moved, "p2").me).toMatchObject({ x: 50, lean: 12 });
    expect(core.view(moved, "p1").rival).toMatchObject({ x: 70, lean: 12 });
    const late = { ...state, tick: GUARD_TICKS + 60 };
    expect(core.view(late, "p2").mat.left).toBeCloseTo(2, 6);
    expect(core.view(late, "p2").mat.right).toBeCloseTo(118, 6);
    expect(core.view(late, "p1").mat.left).toBeCloseTo(2, 6);
  });

  it("replays the same inputs into the same state", () => {
    const play = () => {
      const rng = makeRng(3);
      let state = fresh(6);
      for (let i = 0; i < 1500 && state.result === null; i += 1) {
        for (const seat of ["p1", "p2"] as const) {
          if (rng.chance(0.05) && core.isLegal(state, seat, { type: "hop" }))
            state = hop(state, seat);
        }
        state = wait(state, 1);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});
