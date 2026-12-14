import { describe, expect, it } from "vitest";
import {
  AUTO_FIRE_TICKS,
  CHARGE_TICKS,
  FLIGHT_TICKS,
  GUARD_TICKS,
  LANE_LENGTH,
  POINTS_GOAL,
  RELOAD_TICKS,
  SPAWN_COUNT,
  SPAWN_FIRST,
  SPAWN_INTERVAL,
} from "./constants";
import {
  arriving,
  makeRng,
  quiet,
  run,
  soldier,
  startState,
  withLane,
  withPoints,
} from "./fixtures";
import { castleSmashCore as core, meta } from "./index";
import { apply } from "./rules";
import {
  inSplash,
  powerFor,
  projectDist,
  rangeFor,
  rollSchedule,
  spawnTick,
  speedMultiplier,
  stepLength,
} from "./soldiers";
import type { CastleState } from "./types";

const down = { type: "charge", on: true } as const;
const up = { type: "charge", on: false } as const;

/** Presses, holds `hold` steps and lifts: the ball is then in the air. */
const shoot = (state: CastleState, seat: "p1" | "p2", hold: number): CastleState => {
  let next = apply(state, seat, down);
  next = run(next, hold);
  return apply(next, seat, up);
};

describe("castle smash: setup", () => {
  it("exports the core and its metadata", () => {
    expect(core.id).toBe("78-castle-smash");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(meta).toEqual({
      id: 78,
      slug: "castle-smash",
      name: "Castle Smash",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.bot).toBeDefined();
  });

  it("starts empty with both cannons idle and a full schedule", () => {
    const state = startState();
    expect(state.schedule).toHaveLength(SPAWN_COUNT);
    expect(state.lanes).toEqual({ p1: [], p2: [] });
    expect(state.points).toEqual({ p1: 0, p2: 0 });
    expect(state.cannons.p1).toEqual(state.cannons.p2);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("is deterministic: the same seed gives the same schedule, other seeds differ", () => {
    expect(startState(7).schedule).toEqual(startState(7).schedule);
    expect(rollSchedule(makeRng(1))).not.toEqual(rollSchedule(makeRng(2)));
    expect(run(startState(5), 900)).toEqual(run(startState(5), 900));
  });
});

describe("castle smash: soldiers", () => {
  it("sends one soldier into each lane every 2.2 s, the first after 1 s, the same in both", () => {
    let state = startState(3);
    state = run(state, SPAWN_FIRST - 1);
    expect(state.lanes.p1).toHaveLength(0);
    state = run(state, 1);
    expect(state.lanes.p1).toHaveLength(1);
    expect(state.lanes.p1[0]?.dist).toBe(LANE_LENGTH);
    expect(state.lanes.p2).toEqual(state.lanes.p1);
    state = run(state, SPAWN_INTERVAL);
    expect(state.lanes.p1).toHaveLength(2);
    expect(spawnTick(1)).toBe(SPAWN_FIRST + SPAWN_INTERVAL);
    expect(state.lanes.p1[1]?.id).toBe(1);
  });

  it("walks each type at its own speed and speeds up 8% every 10 s up to double", () => {
    expect(stepLength("grunt", 0)).toBeCloseTo(38 / 60);
    expect(stepLength("runner", 0)).toBeCloseTo(64 / 60);
    expect(stepLength("heavy", 0)).toBeCloseTo(28 / 60);
    expect(speedMultiplier(599)).toBe(1);
    expect(speedMultiplier(600)).toBeCloseTo(1.08);
    expect(speedMultiplier(6000)).toBeCloseTo(1.8);
    expect(speedMultiplier(1_000_000)).toBe(2);
    const state = quiet(withLane(startState(), "p1", [soldier(0, "grunt", 200)]));
    expect(run(state, 60).lanes.p1[0]?.dist).toBeCloseTo(200 - 38, 5);
  });

  it("projects a soldier exactly as the steps walk it", () => {
    const state = quiet(withLane(startState(), "p1", [soldier(0, "runner", 300)]));
    const walked = run(state, 40).lanes.p1[0]?.dist ?? 0;
    expect(projectDist(soldier(0, "runner", 300), 0, 40)).toBeCloseTo(walked, 9);
    expect(projectDist(soldier(0, "runner", 5), 0, 40)).toBeLessThanOrEqual(0);
  });

  it("scores a leak for the sender and removes the soldier", () => {
    const state = quiet(
      withLane(startState(), "p1", [soldier(0, "grunt", 0.5), soldier(1, "heavy", 0.2)]),
    );
    const next = run(state, 1);
    expect(next.lanes.p1).toHaveLength(0);
    expect(next.points).toEqual({ p1: 0, p2: 3 });
    const other = run(quiet(withLane(startState(), "p2", [soldier(0, "runner", 0.5)])), 1);
    expect(other.points).toEqual({ p1: 1, p2: 0 });
  });

  it("measures the splash and the range helpers", () => {
    expect(inSplash(soldier(0, "grunt", 100), 140)).toBe(true);
    expect(inSplash(soldier(0, "grunt", 100), 141)).toBe(false);
    expect(rangeFor(0)).toBe(60);
    expect(rangeFor(1)).toBe(360);
    expect(powerFor(5, CHARGE_TICKS, 6)).toBe(0);
    expect(powerFor(36, CHARGE_TICKS, 6)).toBeCloseTo(0.5);
    expect(powerFor(500, CHARGE_TICKS, 6)).toBe(1);
  });
});

describe("castle smash: the cannon", () => {
  it("charges while held and lands the ball a fixed time after firing", () => {
    const base = quiet(startState());
    let state = apply(base, "p1", down);
    expect(state.cannons.p1.held).toBe(true);
    state = run(state, 36);
    expect(state.cannons.p1.charge).toBe(36);
    state = apply(state, "p1", up);
    expect(state.cannons.p1.held).toBe(false);
    expect(state.cannons.p1.ball).toEqual({ landing: rangeFor(0.5), eta: FLIGHT_TICKS });
    expect(state.cannons.p1.reload).toBe(RELOAD_TICKS);
    expect(state.cannons.p1.shots).toBe(1);
    state = run(state, FLIGHT_TICKS - 1);
    expect(state.cannons.p1.ball?.eta).toBe(1);
    state = run(state, 1);
    expect(state.cannons.p1.ball).toBeNull();
    expect(state.cannons.p1.lastLanding).toBe(rangeFor(0.5));
    expect(RELOAD_TICKS).toBeGreaterThan(FLIGHT_TICKS);
  });

  it("fires a dud at power 0 when the charge is under 0.1 s", () => {
    const state = shoot(quiet(startState()), "p2", 3);
    expect(state.cannons.p2.ball?.landing).toBe(60);
    expect(shoot(quiet(startState()), "p2", 6).cannons.p2.ball?.landing).toBeCloseTo(
      rangeFor(6 / 72),
    );
  });

  it("fires by itself at full power after 1.5 s of holding", () => {
    let state = apply(quiet(startState()), "p1", down);
    state = run(state, AUTO_FIRE_TICKS - 1);
    expect(state.cannons.p1.held).toBe(true);
    state = run(state, 1);
    expect(state.cannons.p1.held).toBe(false);
    expect(state.cannons.p1.ball?.landing).toBe(360);
    expect(state.cannons.p1.reload).toBe(RELOAD_TICKS);
    expect(core.isLegal(state, "p1", up)).toBe(false);
  });

  it("queues a press during the reload and starts charging when it ends", () => {
    let state = shoot(quiet(startState()), "p1", 20);
    state = run(state, 10);
    state = apply(state, "p1", down);
    state = run(state, RELOAD_TICKS - 10);
    expect(state.cannons.p1.reload).toBe(0);
    expect(state.cannons.p1.charge).toBe(0);
    state = run(state, 12);
    expect(state.cannons.p1.charge).toBe(12);
  });

  it("cancels a press that is lifted before the reload ends, with no shot", () => {
    let state = shoot(quiet(startState()), "p1", 20);
    state = apply(state, "p1", down);
    state = run(state, 5);
    state = apply(state, "p1", up);
    expect(state.cannons.p1.shots).toBe(1);
    expect(state.cannons.p1.held).toBe(false);
    expect(state.cannons.p1.charge).toBe(0);
  });

  it("smashes every soldier in the splash, one hit each, and scores for the lane owner", () => {
    const lane = [
      arriving(0, "grunt", 200, 63),
      arriving(1, "runner", 230, 63),
      arriving(2, "heavy", 215, 63),
      arriving(3, "grunt", 340, 63),
    ];
    let state = quiet(withLane(startState(), "p1", lane));
    state = shoot(state, "p1", 36);
    state = run(state, FLIGHT_TICKS);
    expect(state.points.p1).toBe(2);
    expect(state.lanes.p1.map((s) => s.id).sort()).toEqual([2, 3]);
    expect(state.lanes.p1.find((s) => s.id === 2)?.hp).toBe(1);
  });

  it("kills a heavy with a second hit for 2 points", () => {
    let state = quiet(withLane(startState(), "p2", [arriving(0, "heavy", 200, 63, 1)]));
    state = shoot(state, "p2", 36);
    state = run(state, FLIGHT_TICKS);
    expect(state.points).toEqual({ p1: 0, p2: 2 });
    expect(state.lanes.p2).toHaveLength(0);
  });

  it("lets a ball hit only the army that marches at its own wall", () => {
    let state = quiet(withLane(withLane(startState(), "p1", []), "p2", [soldier(0, "grunt", 200)]));
    state = shoot(state, "p1", 36);
    state = run(state, FLIGHT_TICKS);
    expect(state.lanes.p2).toHaveLength(1);
    expect(state.points).toEqual({ p1: 0, p2: 0 });
  });
});

describe("castle smash: illegal inputs", () => {
  const state = startState();

  it("refuses a finger up with no finger down, and a second finger down", () => {
    expect(core.isLegal(state, "p1", up)).toBe(false);
    expect(() => apply(state, "p1", up)).toThrow(/not legal/);
    const held = apply(state, "p1", down);
    expect(core.isLegal(held, "p1", down)).toBe(false);
    expect(core.isLegal(held, "p2", down)).toBe(true);
    expect(core.isLegal(held, "p1", up)).toBe(true);
  });

  it("refuses malformed actions and unknown seats", () => {
    expect(core.isLegal(state, "p1", { type: "tap" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "charge", on: "yes" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p3" as never, down)).toBe(false);
  });

  it("refuses everything once the round is decided", () => {
    const over = { ...state, winner: "p1" } as CastleState;
    expect(core.isLegal(over, "p1", down)).toBe(false);
    expect(core.actor(over)).toBeNull();
    expect(run(over, 5)).toEqual(over);
    expect(core.legalActions?.(over, "p1")).toEqual([]);
  });

  it("lists the legal actions", () => {
    expect(core.legalActions?.(state, "p1")).toEqual([down]);
    expect(core.legalActions?.(apply(state, "p1", down), "p1")).toEqual([up]);
  });

  it("does not change the state it is given", () => {
    const before = JSON.stringify(state);
    apply(state, "p1", down);
    run(state, 30);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("castle smash: winning", () => {
  it("is won by the first seat to 15 points from smashes", () => {
    let state = quiet(
      withPoints(withLane(startState(), "p1", [arriving(0, "heavy", 200, 63, 1)]), 13, 4),
    );
    state = shoot(state, "p1", 36);
    state = run(state, FLIGHT_TICKS);
    expect(state.points.p1).toBe(POINTS_GOAL);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
  });

  it("is won by leaks too: a seat scores when the rival lets soldiers through", () => {
    const state = quiet(
      withPoints(withLane(startState(), "p1", [soldier(0, "heavy", 0.1)]), 3, 14),
    );
    const next = run(state, 1);
    expect(core.outcome(next)).toEqual({ winner: "p2" });
  });

  it("gives an exact tie to the seat whose input was accepted first, and a higher score beats it", () => {
    const lane = [soldier(0, "grunt", 0.1)];
    let both = withLane(withLane(quiet(startState()), "p1", lane), "p2", lane);
    both = withPoints(both, 14, 14);
    both = apply(both, "p2", down);
    both = apply(both, "p1", down);
    expect(core.outcome(run(both, 1))).toEqual({ winner: "p2" });
    const lead = withPoints(
      withLane(withLane(quiet(startState()), "p1", lane), "p2", [soldier(0, "heavy", 0.1)]),
      14,
      13,
    );
    expect(core.outcome(run(lead, 1))).toEqual({ winner: "p1" });
    const noInput = withPoints(
      withLane(withLane(quiet(startState()), "p1", lane), "p2", lane),
      14,
      14,
    );
    expect(core.outcome(run(noInput, 1))).toEqual({ winner: "p1" });
  });

  it("gives the leader the round at the 120 s guard", () => {
    const base = quiet({ ...startState(), tick: GUARD_TICKS - 1 });
    expect(core.outcome(run(withPoints(base, 6, 4), 1))).toEqual({ winner: "p1" });
    expect(core.outcome(run(withPoints(base, 4, 6), 1))).toEqual({ winner: "p2" });
    expect(core.outcome(run(withPoints(base, 6, 4), 0))).toBeNull();
  });

  it("goes to sudden death when level at the guard: the next point wins", () => {
    const base = quiet({ ...startState(), tick: GUARD_TICKS - 1 });
    let state = run(withPoints(base, 5, 5), 1);
    expect(state.suddenDeath).toBe(true);
    expect(core.outcome(state)).toBeNull();
    state = run(state, 50);
    expect(core.outcome(state)).toBeNull();
    const scored = run(withLane(state, "p2", [soldier(0, "grunt", 0.1)]), 1);
    expect(scored.points).toEqual({ p1: 6, p2: 5 });
    expect(core.outcome(scored)).toEqual({ winner: "p1" });
    const equalLeaks = run(
      withLane(withLane(state, "p1", [soldier(0, "grunt", 0.1)]), "p2", [soldier(1, "grunt", 0.1)]),
      1,
    );
    expect(equalLeaks.points).toEqual({ p1: 6, p2: 6 });
    expect(core.outcome(equalLeaks)).toBeNull();
  });
});

describe("castle smash: the view", () => {
  it("shows a seat its own army and cannon, and only the rival's reload", () => {
    let state = quiet(withLane(startState(), "p1", [soldier(0, "grunt", 250)]));
    state = apply(state, "p2", down);
    state = run(state, 30);
    state = shoot(state, "p1", 36);
    const mine = core.view(state, "p1");
    expect(mine.incoming).toHaveLength(1);
    expect(mine.cannon.shots).toBe(1);
    expect(mine.cannon.ball).not.toBeNull();
    expect(mine.rivalReload).toBe(0);
    const theirs = core.view(state, "p2");
    expect(theirs.incoming).toHaveLength(0);
    expect(theirs.cannon.held).toBe(true);
    expect(theirs.rivalReload).toBe(RELOAD_TICKS);
    expect(JSON.stringify(mine)).not.toContain(`"charge":${state.cannons.p2.charge}`);
    expect(Object.keys(mine)).not.toContain("cannons");
    expect(mine.goal).toBe(POINTS_GOAL);
    expect(mine.timeLeft).toBe(GUARD_TICKS - state.tick);
  });

  it("shows the live power and range of a held charge", () => {
    let state = apply(quiet(startState()), "p1", down);
    expect(core.view(state, "p1").cannon.range).toBe(60);
    state = run(state, 36);
    const seen = core.view(state, "p1").cannon;
    expect(seen.power).toBeCloseTo(0.5);
    expect(seen.range).toBeCloseTo(210);
    expect(core.view(run(state, 10_000), "p1").timeLeft).toBe(0);
  });
});
