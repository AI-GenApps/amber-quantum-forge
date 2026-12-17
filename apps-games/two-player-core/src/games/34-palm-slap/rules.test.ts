import { describe, expect, it } from "vitest";
import { exchange, fresh, goLive, makeRng, tap, wait } from "./helpers.testkit";
import {
  core,
  DODGE_HOLD,
  LIVE_STEPS,
  MAX_EXCHANGES,
  metadata,
  READY_STEPS,
  RESULT_STEPS,
  SLAP_FLIGHT,
  TARGET_POINTS,
} from "./index";
import { applyTap } from "./rules";
import type { PalmState } from "./types";

describe("34 palm slap: metadata and setup", () => {
  it("exports the id, kind, a single first-to-5 game and catalog metadata", () => {
    expect(core.id).toBe("34-palm-slap");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 34,
      slug: "palm-slap",
      name: "Palm Slap",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(TARGET_POINTS).toBe(5);
  });

  it("starts in the ready beat with the named seat attacking", () => {
    for (const seat of ["p1", "p2"] as const) {
      const state = fresh(seat);
      expect(state.phase).toBe("ready");
      expect(state.attacker).toBe(seat);
      expect(core.actor(state)).toBe("both");
      expect(core.outcome(state)).toBeNull();
      expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    }
  });

  it("opens the live phase after the 0.5 s ready beat and ignores taps before", () => {
    let state = fresh();
    for (let i = 0; i < READY_STEPS - 1; i += 1) {
      expect(core.isLegal(state, "p1", { type: "tap" })).toBe(false);
      expect(core.isLegal(state, "p2", { type: "tap" })).toBe(false);
      state = wait(state, 1);
    }
    expect(state.phase).toBe("ready");
    state = wait(state, 1);
    expect(state.phase).toBe("live");
    expect(state.phaseTick).toBe(0);
    expect(core.isLegal(state, "p1", { type: "tap" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "tap" })).toBe(true);
  });
});

describe("34 palm slap: how an exchange resolves", () => {
  it("scores the attacker when the slap lands and the defender never dodged", () => {
    const state = exchange(fresh(), { slap: 40 });
    expect(state.verdict).toBe("hit");
    expect(state.scores).toEqual({ p1: 1, p2: 0 });
    expect(state.scorer).toBe("p1");
    expect(state.phase).toBe("result");
  });

  it("lands the slap exactly 12 steps after the tap", () => {
    let state = goLive(fresh());
    state = wait(state, 40);
    state = tap(state, "p1");
    state = wait(state, SLAP_FLIGHT);
    expect(state.verdict).toBeNull();
    expect(core.view(state, "p2").flight).toBe(1);
    state = wait(state, 1);
    expect(state.verdict).toBe("hit");
  });

  it("misses when the dodge is held while the slap lands, with no points", () => {
    const state = exchange(fresh(), { slap: 50, dodge: 50 });
    expect(state.verdict).toBe("miss");
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
    expect(state.scorer).toBeNull();
  });

  it("makes the dodge safe for a slap tapped 12 steps before to 8 steps after the dodge", () => {
    const dodge = 60;
    for (let slap = dodge - SLAP_FLIGHT - 1; slap <= dodge + 12; slap += 1) {
      const verdict = exchange(fresh(), { slap, dodge }).verdict;
      const safe = slap >= dodge - SLAP_FLIGHT && slap <= dodge + DODGE_HOLD - SLAP_FLIGHT - 1;
      expect(verdict, `slap ${slap}`).toBe(safe ? "miss" : "hit");
    }
  });

  it("scores the attacker when the slap lands after the dodge span, and when the dodge came late", () => {
    expect(exchange(fresh(), { slap: 25, dodge: 5 }).verdict).toBe("hit");
    // a slap tapped after the span closed finds a flinch, not a hit
    expect(exchange(fresh(), { slap: 30, dodge: 5 }).verdict).toBe("flinch");
    // dodge 13 steps too late: the slap landed first
    expect(exchange(fresh(), { slap: 30, dodge: 30 + SLAP_FLIGHT + 1 }).verdict).toBe("hit");
  });

  it("counts a dodge tapped on the landing step", () => {
    expect(exchange(fresh(), { slap: 30, dodge: 30 + SLAP_FLIGHT }).verdict).toBe("miss");
  });

  it("calls a flinch when the dodge span ends with no slap, and the attacker scores", () => {
    const state = exchange(fresh(), { dodge: 30 });
    expect(state.verdict).toBe("flinch");
    expect(state.scores).toEqual({ p1: 1, p2: 0 });
    // the span is 21 steps: the verdict arrives then, not later
    let live = goLive(fresh());
    live = wait(live, 30);
    live = wait(tap(live, "p2"), DODGE_HOLD);
    expect(live.phase).toBe("live");
    expect(wait(live, 1).phase).toBe("result");
  });

  it("calls a flinch even when the dodge span is still open as the 3 s end", () => {
    const state = exchange(fresh(), { dodge: LIVE_STEPS - 5 });
    expect(state.verdict).toBe("flinch");
    expect(state.scorer).toBe("p1");
  });

  it("calls a freeze when 3 s pass with no slap and no dodge, and the defender scores", () => {
    const state = exchange(fresh(), {});
    expect(state.verdict).toBe("freeze");
    expect(state.scores).toEqual({ p1: 0, p2: 1 });
    expect(state.scorer).toBe("p2");
    expect(state.phaseTick).toBe(0);
  });

  it("lets a slap tapped on the last live step still land after the 3 s", () => {
    const state = exchange(fresh(), { slap: LIVE_STEPS - 1 });
    expect(state.verdict).toBe("hit");
  });

  it("resolves a slap and a dodge on the same step in the same way whatever the order", () => {
    const order = (first: "p1" | "p2") => {
      let state = wait(goLive(fresh()), 20);
      const second = first === "p1" ? "p2" : "p1";
      state = tap(tap(state, first), second);
      return wait(state, 30).verdict;
    };
    expect(order("p1")).toBe("miss");
    expect(order("p2")).toBe("miss");
  });
});

describe("34 palm slap: roles, beats and the view", () => {
  it("swaps the roles after the result beat and starts a new ready beat", () => {
    let state = exchange(fresh(), { slap: 40 });
    expect(state.phase).toBe("result");
    state = wait(state, RESULT_STEPS - 1);
    expect(state.phase).toBe("result");
    state = wait(state, 1);
    expect(state.phase).toBe("ready");
    expect(state.attacker).toBe("p2");
    expect(state.exchange).toBe(2);
    expect(state.slapAt).toBeNull();
    expect(state.dodgeAt).toBeNull();
    expect(state.verdict).toBeNull();
    expect(state.scores).toEqual({ p1: 1, p2: 0 });
  });

  it("allows one tap per seat per exchange and none in the result beat", () => {
    let state = wait(goLive(fresh()), 10);
    state = tap(state, "p1");
    expect(core.isLegal(state, "p1", { type: "tap" })).toBe(false);
    expect(() => applyTap(state, "p1")).toThrow(/p1 cannot tap now/);
    expect(core.isLegal(state, "p2", { type: "tap" })).toBe(true);
    state = tap(state, "p2");
    expect(core.isLegal(state, "p2", { type: "tap" })).toBe(false);
    const result = wait(state, 40);
    expect(result.phase).toBe("result");
    expect(core.isLegal(result, "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(result, "p2", { type: "tap" })).toBe(false);
  });

  it("stops the attacker from slapping once the 3 s have run out", () => {
    const live = { ...goLive(fresh()), phaseTick: LIVE_STEPS };
    expect(core.isLegal(live, "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(live, "p2", { type: "tap" })).toBe(true);
  });

  it("rejects malformed actions", () => {
    const live = goLive(fresh());
    for (const bad of [null, undefined, {}, { type: "slap" }, "tap", 0]) {
      expect(core.isLegal(live, "p1", bad as never)).toBe(false);
    }
  });

  it("shows each seat its role, the ring, the flight and the public dodge", () => {
    let state = goLive(fresh());
    expect(core.view(state, "p1")).toMatchObject({
      role: "attacker",
      phase: "live",
      ringLeft: 1,
      t: 0,
      flight: null,
      canAct: true,
      dodgeActive: false,
    });
    expect(core.view(state, "p2").role).toBe("defender");
    state = wait(state, 90);
    expect(core.view(state, "p1").ringLeft).toBeCloseTo(0.5, 5);
    state = tap(state, "p2");
    const seen = core.view(state, "p1");
    expect(seen.dodgeActive).toBe(true);
    expect(seen.dodgeAt).toBe(90);
    expect(seen.canAct).toBe(true);
    expect(core.view(state, "p2").canAct).toBe(false);
    state = wait(tap(state, "p1"), 6);
    expect(core.view(state, "p2").flight).toBeCloseTo(0.5, 5);
    expect(core.view(fresh(), "p1")).toMatchObject({ ringLeft: 1, flight: null, canAct: false });
    const over = exchange(fresh(), { slap: 10 });
    expect(core.view(over, "p2")).toMatchObject({
      ringLeft: 0,
      flight: 1,
      verdict: "hit",
      scorer: "p1",
    });
  });
});

describe("34 palm slap: winning and the exchange cap", () => {
  const near = (p1: number, p2: number, exchange = 8): PalmState => ({
    ...fresh(),
    scores: { p1, p2 },
    exchange,
  });

  it("is won by the first seat to 5 points, and nothing moves afterwards", () => {
    const won = exchange(near(4, 2), { slap: 20 });
    expect(won.winner).toBe("p1");
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    expect(core.isLegal(won, "p1", { type: "tap" })).toBe(false);
    expect(wait(won, 100)).toBe(won);
    expect(core.score?.(won)).toEqual({ p1: 5, p2: 2 });
  });

  it("lets the defender win on a freeze or a miss-free point", () => {
    const won = exchange(near(1, 4), {});
    expect(won.verdict).toBe("freeze");
    expect(core.outcome(won)).toEqual({ winner: "p2" });
  });

  it("does not end the game on a miss at 4 points", () => {
    const state = exchange(near(4, 4), { slap: 20, dodge: 20 });
    expect(core.outcome(state)).toBeNull();
  });

  it("ends a long game after 40 exchanges: the leader wins on points", () => {
    const last = near(3, 2, MAX_EXCHANGES);
    expect(core.outcome(exchange(last, { slap: 10, dodge: 10 }))).toEqual({ winner: "p1" });
    expect(
      core.outcome(exchange({ ...last, scores: { p1: 2, p2: 3 } }, { slap: 10, dodge: 10 })),
    ).toEqual({
      winner: "p2",
    });
  });

  it("calls equal points at the cap a draw", () => {
    const last = near(3, 3, MAX_EXCHANGES);
    const drawn = exchange(last, { slap: 10, dodge: 10 });
    expect(core.outcome(drawn)).toEqual({ winner: "draw" });
    expect(core.actor(drawn)).toBeNull();
  });

  it("is not decided by an exchange count below the cap", () => {
    expect(
      core.outcome(exchange(near(2, 2, MAX_EXCHANGES - 1), { slap: 10, dodge: 10 })),
    ).toBeNull();
  });
});

describe("34 palm slap: purity and determinism", () => {
  it("never changes its input state", () => {
    const live = wait(goLive(fresh()), 12);
    const frozen = JSON.stringify(live);
    tap(live, "p1");
    wait(live, 5);
    expect(JSON.stringify(live)).toBe(frozen);
  });

  it("gives the same state for the same inputs", () => {
    const play = () => exchange(fresh("p2", 9), { slap: 33, dodge: 40 });
    expect(play()).toEqual(play());
  });
});

describe("34 palm slap: a fair start", () => {
  const init = (seed: number, firstSeat: "p1" | "p2") =>
    core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

  it("tosses a seeded coin for the starting edge, whichever seat the round names first", () => {
    const edges = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const s = init(seed, "p1");
      expect(init(seed, "p2")).toEqual(s);
      edges.add(s.attacker);
    }
    expect(edges).toEqual(new Set(["p1", "p2"]));
  });
});
