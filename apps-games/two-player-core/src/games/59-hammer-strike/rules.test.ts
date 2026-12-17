import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import {
  AUTO_FIRE_TICKS,
  angleAt,
  BELL_ANGLE,
  hitScore,
  isBell,
  MAX_ANGLE,
  PERIOD,
  RESULT_TICKS,
  SWING_SPEEDS,
  speedFor,
} from "./gauge";
import { fresh, makeRng, pastBeat, posOf, strikeBoth, tap, wait, withPos } from "./helpers.testkit";
import { core, metadata } from "./index";
import { apply, isLegal, step, view } from "./rules";

describe("59 hammer strike: metadata and setup", () => {
  it("exports the id, kind, match rules and catalog metadata", () => {
    expect(core.id).toBe("59-hammer-strike");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 59,
      slug: "hammer-strike",
      name: "Hammer Strike",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts swing 1 with both seats free to tap and different needle phases", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const state = fresh(seed);
      expect(state.swing).toBe(1);
      expect(state.phase).toBe("swinging");
      expect(core.actor(state)).toBe("both");
      expect(core.outcome(state)).toBeNull();
      expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
      const gap = Math.abs(state.pos.p1 - state.pos.p2);
      expect(Math.min(gap, PERIOD - gap)).toBeGreaterThanOrEqual(PERIOD / 4 - 1e-9);
    }
  });
});

describe("59 hammer strike: the gauge", () => {
  it("sweeps like a pendulum between -60 and +60", () => {
    expect(angleAt(0)).toBe(-60);
    expect(angleAt(60)).toBe(0);
    expect(angleAt(120)).toBe(60);
    expect(angleAt(180)).toBe(0);
    expect(angleAt(240)).toBe(-60);
    expect(angleAt(-60)).toBe(0);
    expect(angleAt(300)).toBe(0);
  });

  it("scores 100 at dead centre, a straight line down to 0 at the ends", () => {
    expect(hitScore(0)).toBe(100);
    expect(hitScore(BELL_ANGLE)).toBe(100);
    expect(hitScore(-BELL_ANGLE)).toBe(100);
    expect(hitScore(30)).toBe(50);
    expect(hitScore(-30)).toBe(50);
    expect(hitScore(MAX_ANGLE)).toBe(0);
    expect(hitScore(-MAX_ANGLE)).toBe(0);
    expect(hitScore(6)).toBe(90);
    expect(hitScore(2)).toBe(97);
    expect(isBell(100)).toBe(true);
    expect(isBell(99)).toBe(false);
    expect(isBell(null)).toBe(false);
  });

  it("runs at 90, 120 and 150 degrees per second, and 150 in sudden death", () => {
    expect(SWING_SPEEDS).toEqual([90, 120, 150]);
    expect([1, 2, 3, 4, 9].map(speedFor)).toEqual([90, 120, 150, 150, 150]);
    const state = withPos(fresh(), 0, 100);
    expect(wait(state, 60).pos.p1).toBeCloseTo(90, 9);
    expect(core.view(wait(state, 6), "p1").speed).toBe(90);
  });
});

describe("59 hammer strike: striking", () => {
  it("stops the needle at its angle and scores the hit; the rival stays hidden", () => {
    const state = tap(withPos(fresh(), posOf(-24), posOf(30)), "p1");
    expect(state.hits).toEqual({ p1: 60, p2: null });
    expect(state.stopAngles.p1).toBe(-24);
    const mine = core.view(state, "p1");
    expect(mine).toMatchObject({ struck: true, ownHit: 60, angle: -24, rivalHit: null });
    const theirs = core.view(state, "p2");
    expect(theirs).toMatchObject({ struck: false, ownHit: null, rivalHit: null });
    expect(JSON.stringify(theirs)).not.toContain("60,");
    // the struck needle is frozen, the free one keeps moving
    const later = wait(state, 10);
    expect(later.pos.p1).toBe(state.pos.p1);
    expect(later.pos.p2).not.toBe(state.pos.p2);
  });

  it("rings the bell for a dead-centre stop", () => {
    expect(tap(withPos(fresh(), posOf(1), 0), "p1").hits.p1).toBe(100);
  });

  it("lets each seat strike only once per swing", () => {
    const state = tap(fresh(), "p1");
    expect(isLegal(state, "p1", { type: "tap" })).toBe(false);
    expect(isLegal(state, "p2", { type: "tap" })).toBe(true);
    expect(() => apply(state, "p1", { type: "tap" })).toThrow(/cannot strike/);
  });

  it("rejects invalid input", () => {
    const state = fresh();
    expect(isLegal(state, "p1", { type: "swing" } as never)).toBe(false);
    expect(isLegal(state, "p1", undefined as never)).toBe(false);
    expect(isLegal(state, "p3" as never, { type: "tap" })).toBe(false);
    expect(() => apply(state, "p1", { type: "swing" } as never)).toThrow();
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    tap(state, "p2");
    wait(state, 5);
    expect(JSON.stringify(state)).toBe(copy);
  });

  it("fires an unstruck needle by itself after 4 seconds", () => {
    const state = wait(fresh(), AUTO_FIRE_TICKS - 1);
    expect(state.hits).toEqual({ p1: null, p2: null });
    const fired = wait(state, 1);
    expect(fired.phase).toBe("result");
    expect(fired.hits.p1).toBe(hitScore(fired.stopAngles.p1 as number));
    expect(fired.hits.p2).toBe(hitScore(fired.stopAngles.p2 as number));
    expect(fired.hits.p1).not.toBeNull();
  });

  it("auto-fires only the seat that has not struck", () => {
    const state = wait(tap(withPos(fresh(), posOf(0), 10), "p1"), AUTO_FIRE_TICKS);
    expect(state.hits.p1).toBe(100);
    expect(state.phase).toBe("result");
  });
});

describe("59 hammer strike: swings and the result", () => {
  it("shows both hits for a 1.2 s beat, then starts the next swing with new phases", () => {
    const struck = strikeBoth(fresh(), -12, 6);
    expect(struck.phase).toBe("result");
    expect(struck.hits).toEqual({ p1: 80, p2: 90 });
    expect(struck.totals).toEqual({ p1: 80, p2: 90 });
    expect(core.view(struck, "p1").rivalHit).toBe(90);
    expect(core.view(struck, "p2").rivalHit).toBe(80);
    expect(isLegal(struck, "p1", { type: "tap" })).toBe(false);
    expect(wait(struck, RESULT_TICKS - 1).phase).toBe("result");
    const next = wait(struck, RESULT_TICKS);
    expect(next.phase).toBe("swinging");
    expect(next.swing).toBe(2);
    expect(next.hits).toEqual({ p1: null, p2: null });
    expect(next.elapsed).toBe(0);
    expect(next.pos).not.toEqual(struck.pos);
    expect(core.view(next, "p1").rivalHit).toBeNull();
    expect(core.view(next, "p1").totals).toEqual({ p1: 80, p2: 90 });
  });

  it("decides the round after 3 swings by the higher total", () => {
    let state = fresh();
    for (const [a1, a2] of [
      [0, 30],
      [6, 30],
      [-12, 30],
    ] as const) {
      expect(core.outcome(state)).toBeNull();
      state = pastBeat(strikeBoth(state, a1, a2));
    }
    expect(state.phase).toBe("done");
    expect(state.totals).toEqual({ p1: 100 + 90 + 80, p2: 150 });
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(core.view(state, "p2").winner).toBe("p1");
    expect(core.view(state, "p1").rivalHit).toBe(50);
  });

  it("lets seat 2 win with the higher total", () => {
    let state = fresh();
    for (let i = 0; i < 3; i += 1) state = pastBeat(strikeBoth(state, 30, -6));
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("ignores everything once the round is done", () => {
    let state = fresh();
    for (let i = 0; i < 3; i += 1) state = pastBeat(strikeBoth(state, 0, 30));
    expect(step(state, makeRng(1))).toBe(state);
    expect(isLegal(state, "p1", { type: "tap" })).toBe(false);
  });

  it("runs sudden death at 150 deg/s after a tie, until the totals differ", () => {
    let state = fresh();
    for (let i = 0; i < 3; i += 1) state = pastBeat(strikeBoth(state, 12, 12));
    expect(state.totals.p1).toBe(state.totals.p2);
    expect(state.phase).toBe("swinging");
    expect(state.swing).toBe(4);
    expect(core.view(state, "p1")).toMatchObject({ sudden: true, speed: 150 });
    expect(core.outcome(state)).toBeNull();
    // another tie repeats the swing
    state = pastBeat(strikeBoth(state, 12, 12));
    expect(state.swing).toBe(5);
    expect(core.outcome(state)).toBeNull();
    // the better hit wins
    state = pastBeat(strikeBoth(state, 30, 3));
    expect(state.phase).toBe("done");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(state.totals.p2).toBeGreaterThan(state.totals.p1);
  });

  it("is a one-round match that ends with a winner and never a draw", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "bot", level: 1, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(["p1", "p2"]).toContain(match.winner);
  });
});

describe("59 hammer strike: determinism", () => {
  it("gives the same round from the same seed and inputs", () => {
    const play = () => {
      let state = fresh(11);
      state = wait(state, 20, 3);
      state = tap(state, "p2");
      return wait(state, 400, 3);
    };
    expect(play()).toEqual(play());
    expect(fresh(2)).not.toEqual(fresh(3));
  });

  it("view reports the seat, tick and phase", () => {
    const state = wait(fresh(), 7);
    expect(view(state, "p2")).toMatchObject({ you: "p2", tick: 7, swing: 1, phase: "swinging" });
  });
});
