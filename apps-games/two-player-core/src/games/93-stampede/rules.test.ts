import { describe, expect, it } from "vitest";
import {
  FIRST_ARRIVAL,
  HAZARD_KINDS,
  JUMP_HEIGHT,
  JUMP_STEPS,
  RECOVER_STEPS,
  ROUND_CAP,
  SAFE_HEIGHT,
} from "./constants";
import { fresh, hazard, jump, runnerWith, wait, withHazards } from "./helpers.testkit";
import { core, metadata, SAFE_CENTRE, SAFE_WINDOW } from "./index";
import { canJump, heightOf, isAirborne, jumpHeight } from "./jump";
import type { StampedeAction, StampedeState } from "./types";

describe("93 stampede: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("93-stampede");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 93,
      slug: "stampede",
      name: "Boulder Leap",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("is first to 3 rounds, at most 5", () => {
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
  });

  it("starts with both runners alive, nothing cleared, and the first hazard 2 s out", () => {
    const state = fresh();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    expect(state.runners.p1).toEqual(runnerWith());
    expect(state.runners.p2).toEqual(runnerWith());
    expect(state.hazards[0]?.arrive).toBe(FIRST_ARRIVAL);
    expect(state.hazards.length).toBeGreaterThan(3);
  });

  it("is a pure function of the seed", () => {
    expect(fresh(4)).toEqual(fresh(4));
    expect(fresh(4).hazards).not.toEqual(fresh(5).hazards);
  });
});

describe("93 stampede: the jump", () => {
  it("is airborne 0.55 s, reaches 70 pt and is back on the ground after", () => {
    expect(JUMP_STEPS).toBe(33);
    expect(jumpHeight(0)).toBe(0);
    expect(jumpHeight(JUMP_STEPS)).toBe(0);
    expect(jumpHeight(-3)).toBe(0);
    expect(jumpHeight(99)).toBe(0);
    expect(jumpHeight(JUMP_STEPS / 2)).toBeCloseTo(JUMP_HEIGHT, 6);
    let peak = 0;
    for (let step = 0; step <= JUMP_STEPS; step += 1) peak = Math.max(peak, jumpHeight(step));
    expect(peak).toBeLessThanOrEqual(JUMP_HEIGHT);
    expect(jumpHeight(10)).toBeGreaterThan(jumpHeight(2));
  });

  it("has a wide enough safe stretch (height 40 or more) to jump a boulder, centred mid-jump", () => {
    const { first, last } = SAFE_WINDOW;
    expect(jumpHeight(first - 1)).toBeLessThan(SAFE_HEIGHT);
    expect(jumpHeight(first)).toBeGreaterThanOrEqual(SAFE_HEIGHT);
    expect(jumpHeight(last)).toBeGreaterThanOrEqual(SAFE_HEIGHT);
    expect(jumpHeight(last + 1)).toBeLessThan(SAFE_HEIGHT);
    expect(SAFE_CENTRE).toBe(JUMP_STEPS / 2);
    const boulder = HAZARD_KINDS.boulder;
    const overlapSteps = Math.floor(((2 * (20 + boulder.radius)) / boulder.speed) * 60) + 1;
    expect(last - first + 1).toBeGreaterThan(overlapSteps + 6);
  });

  it("starts at a tap and blocks another until landed plus a 0.1 s recovery", () => {
    const state = withHazards([]);
    expect(core.isLegal(state, "p1", { type: "jump" })).toBe(true);
    const jumped = jump(state, "p1");
    expect(jumped.runners.p1.jumpAt).toBe(0);
    expect(jumped.runners.p2.jumpAt).toBeNull();
    const air = wait(jumped, JUMP_STEPS - 1);
    expect(isAirborne(air.runners.p1, air.tick)).toBe(true);
    expect(core.isLegal(air, "p1", { type: "jump" })).toBe(false);
    const landed = wait(jumped, JUMP_STEPS);
    expect(isAirborne(landed.runners.p1, landed.tick)).toBe(false);
    expect(heightOf(landed.runners.p1, landed.tick)).toBe(0);
    expect(core.isLegal(landed, "p1", { type: "jump" })).toBe(false);
    const recovering = wait(jumped, JUMP_STEPS + RECOVER_STEPS - 1);
    expect(core.isLegal(recovering, "p1", { type: "jump" })).toBe(false);
    const ready = wait(jumped, JUMP_STEPS + RECOVER_STEPS);
    expect(core.isLegal(ready, "p1", { type: "jump" })).toBe(true);
    expect(core.isLegal(ready, "p2", { type: "jump" })).toBe(true);
  });

  it("refuses a jump from a runner that is out, an unknown seat, a bad action or a decided round", () => {
    const state = withHazards([]);
    const out: StampedeState = {
      ...state,
      runners: { ...state.runners, p1: runnerWith({ alive: false }) },
    };
    expect(core.isLegal(out, "p1", { type: "jump" })).toBe(false);
    expect(canJump(out.runners.p1, 5)).toBe(false);
    expect(core.isLegal(state, "p3" as never, { type: "jump" })).toBe(false);
    for (const bad of [null, { type: "tap" }, {}] as unknown[]) {
      expect(core.isLegal(state, "p1", bad as StampedeAction)).toBe(false);
      expect(() =>
        core.apply(state, "p1", bad as StampedeAction, { rng: undefined as never }),
      ).toThrow(/cannot jump/);
    }
    const done: StampedeState = { ...state, winner: "p2" };
    expect(core.isLegal(done, "p1", { type: "jump" })).toBe(false);
    expect(core.actor(done)).toBeNull();
    expect(wait(done, 4)).toBe(done);
    expect(() => jump(jump(state, "p1"), "p1")).toThrow(/cannot jump/);
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    jump(state, "p1");
    wait(state, 6);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("93 stampede: hits and rounds", () => {
  // A boulder from the left arriving at step 60 (hit while |distance| <= 42 pt, steps 50 to 70).
  const boulder = hazard({ arrive: 60 });

  it("knocks out a runner on the ground when a hazard is over its x range, and the other seat wins", () => {
    const state = withHazards([boulder]);
    const early = wait(state, 49);
    expect(early.winner).toBeNull();
    const hit = wait(state, 60);
    expect(hit.runners.p1.alive).toBe(false);
    expect(hit.runners.p2.alive).toBe(false);
    // only p2 stays on the ground here, so give p1 a jump and see exactly one out
    const p1Jumps = withHazards([boulder], {
      runners: { p1: runnerWith({ jumpAt: 60 - 16 }), p2: runnerWith() },
    });
    const one = wait(p1Jumps, 60);
    expect(one.runners.p1.alive).toBe(true);
    expect(one.runners.p2.alive).toBe(false);
    expect(core.outcome(one)).toEqual({ winner: "p1" });
    expect(one.tick).toBeLessThan(60 + 1);
  });

  it("ends the round on the first step exactly one runner is out", () => {
    const state = withHazards([boulder], {
      runners: { p1: runnerWith({ jumpAt: 44 }), p2: runnerWith() },
    });
    const end = wait(state, 200);
    expect(end.winner).toBe("p1");
    expect(end.tick).toBe(50);
    expect(core.actor(end)).toBeNull();
  });

  it("draws the round when both runners are hit on the same step", () => {
    const end = wait(withHazards([boulder]), 200);
    expect(end.winner).toBe("draw");
    expect(core.outcome(end)).toEqual({ winner: "draw" });
    expect(end.runners.p1.alive).toBe(false);
    expect(end.runners.p2.alive).toBe(false);
  });

  it("lets a runner that is high enough pass under a hazard and counts it as cleared", () => {
    const state = withHazards([boulder], {
      runners: { p1: runnerWith({ jumpAt: 44 }), p2: runnerWith({ jumpAt: 44 }) },
    });
    const after = wait(state, 120);
    expect(after.winner).toBeNull();
    expect(after.runners.p1.cleared).toBe(1);
    expect(after.runners.p2.cleared).toBe(1);
    expect(after.hazards).toEqual([]);
    expect(core.score?.(after)).toEqual({ p1: 1, p2: 1 });
  });

  it("hits a jump that is too early or too late", () => {
    for (const jumpAt of [10, 80]) {
      const state = withHazards([boulder], {
        runners: { p1: runnerWith({ jumpAt }), p2: runnerWith({ jumpAt: 44 }) },
      });
      const end = wait(state, 200);
      expect(end.winner).toBe("p2");
    }
  });

  it("gives credit to the survivor only, and only once per hazard", () => {
    const state = withHazards([boulder, hazard({ id: 1, arrive: 200, side: "right" })], {
      runners: { p1: runnerWith({ jumpAt: 44 }), p2: runnerWith({ jumpAt: 44 }) },
    });
    const mid = wait(state, 150);
    expect(mid.runners.p1.cleared).toBe(1);
    expect(core.view(mid, "p1").runners.p1.cleared).toBe(1);
  });

  it("draws a round both runners survive to 60 s", () => {
    const calm = withHazards([]);
    const before = wait(calm, ROUND_CAP - 1);
    expect(before.winner).toBeNull();
    const end = wait(before, 1);
    expect(end.tick).toBe(ROUND_CAP);
    expect(core.outcome(end)).toEqual({ winner: "draw" });
  });
});

describe("93 stampede: view", () => {
  it("shows both runners and the hazards that have been announced, to either seat", () => {
    const h = hazard({ arrive: 120, side: "right" });
    const state = withHazards([h]);
    const telegraphAt = h.arrive - Math.ceil((180 / 240) * 60) - 36;
    expect(core.view(wait(state, telegraphAt - 1), "p1").hazards).toEqual([]);
    const announced = core.view(wait(state, telegraphAt), "p2");
    expect(announced.you).toBe("p2");
    expect(announced.hazards).toHaveLength(1);
    expect(announced.hazards[0]).toMatchObject({ side: "right", kind: "boulder", telegraph: true });
    expect(announced.hazards[0]?.eta).toBe(h.arrive - telegraphAt);
    expect(announced.hazards[0]?.x).toBeGreaterThan(180);
    const entered = core.view(wait(state, 100), "p1");
    expect(entered.hazards[0]?.telegraph).toBe(false);
    expect(entered.hazards[0]?.x).toBeLessThan(180);
    const left = withHazards([hazard({ arrive: 120 })]);
    expect(core.view(wait(left, 100), "p1").hazards[0]?.x).toBeLessThan(0);
    expect(core.view(wait(state, telegraphAt), "p1").hazards).toEqual(announced.hazards);
  });

  it("reports the runner's height, jump state and whether it may jump", () => {
    const state = wait(jump(withHazards([]), "p1"), 10);
    const mine = core.view(state, "p1").runners.p1;
    expect(mine.airborne).toBe(true);
    expect(mine.canJump).toBe(false);
    expect(mine.height).toBeGreaterThan(40);
    expect(core.view(state, "p1").runners.p2).toMatchObject({
      height: 0,
      canJump: true,
      alive: true,
    });
    expect(core.view(state, "p2").runners).toEqual(core.view(state, "p1").runners);
  });
});

describe("93 stampede: determinism", () => {
  it("replays the same round from the same seed and inputs", () => {
    const play = (seed: number): StampedeState => {
      let state = fresh(seed);
      for (let i = 0; i < 600 && core.outcome(state) === null; i += 1) {
        if (i % 50 === 10 && core.isLegal(state, "p1", { type: "jump" })) state = jump(state, "p1");
        state = wait(state, 1);
      }
      return state;
    };
    expect(play(9)).toEqual(play(9));
  });
});
