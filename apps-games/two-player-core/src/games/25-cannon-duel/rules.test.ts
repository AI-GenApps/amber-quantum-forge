import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import type { Seat } from "../../match/seats";
import {
  ANGLE_MAX,
  ANGLE_MIN,
  ANGLE_PERIOD,
  AUTO_LOCK_TICKS,
  BEAT_TICKS,
  MAX_FLIGHT_STEPS,
  MAX_SHOTS,
  POWER_MAX,
  POWER_MIN,
  POWER_PERIOD,
  RIDGE_CENTER_MAX,
  RIDGE_CENTER_MIN,
  RIDGE_HEIGHT_MAX,
  RIDGE_HEIGHT_MIN,
} from "./constants";
import { makeRng, startState } from "./fixtures";
import { frameFor, summariseShot } from "./flight";
import { cannonDuelCore as core, meta } from "./index";
import { angleFromMarker, markerOf, powerFromMarker } from "./rules";
import { ridgeHeight } from "./terrain";
import type { CannonState } from "./types";

const stop = { type: "stop" } as const;
const ctx = (seed = 3) => ({ rng: makeRng(seed) });

const run = (state: CannonState, steps: number, seed = 9): CannonState => {
  const rng = makeRng(seed);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) as CannonState;
  return next;
};

/** Steps until the state leaves `stage`, returning the state just after it did. */
const runPast = (state: CannonState, stage: CannonState["stage"], limit = 5000): CannonState => {
  const rng = makeRng(11);
  let next = state;
  for (let i = 0; i < limit && next.stage === stage; i += 1) {
    next = core.step?.(next, { rng }) as CannonState;
  }
  return next;
};

/** A shell in flight at a chosen spot, shot by `seat`, in that seat's frame. */
const flying = (
  base: CannonState,
  seat: Seat,
  pos: { x: number; y: number },
  vel: { x: number; y: number },
  trail = 1,
): CannonState => ({
  ...base,
  turn: seat,
  stage: "flight",
  stageTick: base.tick,
  angle: 1,
  power: 1,
  flight: {
    seat,
    angle: 1,
    power: 1,
    shell: { pos, vel },
    trail: Array.from({ length: trail }, () => pos),
  },
});

describe("cannon duel: setup", () => {
  it("exports the core and metadata", () => {
    expect(core.id).toBe("25-cannon-duel");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
    expect(meta).toEqual({
      id: 25,
      slug: "cannon-duel",
      name: "Cannon Duel",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.bot).toBeDefined();
  });

  it("rolls a ridge and a wind inside the rules, and gives the first shot to the first seat", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const state = startState(seed, seed % 2 === 0 ? "p1" : "p2");
      expect(state.ridge.center).toBeGreaterThanOrEqual(RIDGE_CENTER_MIN);
      expect(state.ridge.center).toBeLessThanOrEqual(RIDGE_CENTER_MAX);
      expect(state.ridge.height).toBeGreaterThanOrEqual(RIDGE_HEIGHT_MIN);
      expect(state.ridge.height).toBeLessThanOrEqual(RIDGE_HEIGHT_MAX);
      expect(Math.abs(state.wind.accel)).toBeLessThanOrEqual(40 * 0.12 + 1e-9);
      expect(state.turn).toBe(seed % 2 === 0 ? "p1" : "p2");
      expect(state.stage).toBe("angle");
      expect(core.outcome(state)).toBeNull();
    }
  });

  it("is deterministic: the same seed gives the same round", () => {
    expect(startState(8)).toEqual(startState(8));
    expect(startState(8).ridge).not.toEqual(startState(9).ridge);
  });
});

describe("cannon duel: bars", () => {
  it("sweeps each bar as a pure function of the step and restarts it with its stage", () => {
    let state = startState();
    expect(markerOf(state)).toBe(0);
    state = run(state, ANGLE_PERIOD / 2);
    expect(markerOf(state)).toBeCloseTo(1, 9);
    state = run(state, ANGLE_PERIOD / 2);
    expect(markerOf(state)).toBeCloseTo(0, 9);
    state = run(state, 20);
    const locked = core.apply(state, "p1", stop, ctx());
    expect(locked.stage).toBe("power");
    expect(markerOf(locked)).toBe(0);
    expect(markerOf(run(locked, POWER_PERIOD / 2))).toBeCloseTo(1, 9);
  });

  it("maps the bars to 15 to 80 degrees and 20 to 100 percent", () => {
    expect(angleFromMarker(0)).toBeCloseTo(ANGLE_MIN, 9);
    expect(angleFromMarker(1)).toBeCloseTo(ANGLE_MAX, 9);
    expect(ANGLE_MIN).toBeCloseTo((15 * Math.PI) / 180, 9);
    expect(ANGLE_MAX).toBeCloseTo((80 * Math.PI) / 180, 9);
    expect(powerFromMarker(0)).toBe(POWER_MIN);
    expect(powerFromMarker(1)).toBe(POWER_MAX);
    expect(markerOf(run(startState(), 5))).toBeCloseTo(5 * (2 / ANGLE_PERIOD), 9);
  });

  it("has no marker once the shell flies", () => {
    const state = flying(startState(), "p1", { x: 50, y: 10 }, { x: 0, y: 0 });
    expect(markerOf(state)).toBeNull();
  });

  it("a first stop locks the angle, a second locks the power and fires", () => {
    let state = run(startState(), 39);
    expect(markerOf(state)).toBeCloseTo(1, 9);
    state = core.apply(state, "p1", stop, ctx());
    expect(state.angle).toBeCloseTo(ANGLE_MAX, 9);
    expect(state.stage).toBe("power");
    state = run(state, 30);
    state = core.apply(state, "p1", stop, ctx());
    expect(state.stage).toBe("flight");
    expect(state.power).toBeCloseTo(POWER_MAX, 9);
    expect(state.flight?.seat).toBe("p1");
  });

  it("locks an idle bar by itself after 4 seconds, both bars", () => {
    let state = run(startState(), AUTO_LOCK_TICKS - 1);
    expect(state.stage).toBe("angle");
    state = run(state, 1);
    expect(state.stage).toBe("power");
    expect(state.angle).not.toBeNull();
    state = run(state, AUTO_LOCK_TICKS - 1);
    expect(state.stage).toBe("power");
    state = run(state, 1);
    expect(state.stage).toBe("flight");
  });

  it("a stopped shot flies exactly the way the planner's simulation says", () => {
    for (const seat of ["p1", "p2"] as const) {
      let state = startState(4, seat);
      state = core.apply(run(state, 20), seat, stop, ctx());
      state = core.apply(run(state, 17), seat, stop, ctx());
      const { angle, power } = state.flight ?? { angle: 0, power: 0 };
      const predicted = summariseShot(frameFor(state, seat), { angle, power });
      state = runPast(state, "flight");
      expect(state.last?.end).toBe(predicted.end);
      expect(state.last?.landing.x).toBeCloseTo(predicted.landing.x, 9);
    }
  });
});

describe("cannon duel: shots", () => {
  it("a shell touching the rival circle wins the round for the shooter", () => {
    const state = flying(startState(), "p1", { x: 89.5, y: 59.5 }, { x: 70, y: 0 });
    const next = core.step?.(state, ctx()) as CannonState;
    expect(next.stage).toBe("over");
    expect(next.winner).toBe("p1");
    expect(next.last?.end).toBe("hit");
    expect(core.outcome(next)).toEqual({ winner: "p1" });
    expect(core.actor(next)).toBeNull();
    expect(next.shots.p1).toBe(0);
  });

  it("seat 2 wins by hitting seat 1's cannon, flying in its own frame", () => {
    const state = flying(startState(1, "p2"), "p2", { x: 89.5, y: 59.5 }, { x: 70, y: 0 });
    const next = core.step?.(state, ctx()) as CannonState;
    expect(core.outcome(next)).toEqual({ winner: "p2" });
  });

  it("a shell that lands on the ground misses, leaves a crater, drifts the wind and passes the turn", () => {
    const base = flying(startState(2), "p1", { x: 70, y: 61.5 }, { x: 10, y: 30 });
    const missed = core.step?.(base, ctx()) as CannonState;
    expect(missed.stage).toBe("beat");
    expect(missed.last?.end).toBe("ground");
    expect(missed.craters).toHaveLength(1);
    expect(missed.craters[0]).toBeCloseTo(missed.last?.landing.x ?? -1, 9);
    expect(missed.shots).toEqual({ p1: 1, p2: 0 });
    expect(missed.wind).not.toEqual(base.wind);
    expect(core.outcome(missed)).toBeNull();
    const next = run(missed, BEAT_TICKS);
    expect(next.stage).toBe("angle");
    expect(next.turn).toBe("p2");
    expect(next.angle).toBeNull();
    expect(next.craters).toEqual(missed.craters);
  });

  it("keeps a crater in world coordinates when seat 2 misses", () => {
    const base = flying(startState(2), "p2", { x: 70, y: 61.5 }, { x: 10, y: 30 });
    const missed = core.step?.(base, ctx()) as CannonState;
    expect(missed.craters[0]).toBeCloseTo(100 - (missed.last?.landing.x ?? 0), 9);
  });

  it("a ridge stops a flat lob", () => {
    const base = startState(6);
    const centre = base.ridge.center;
    const state = flying(
      base,
      "p1",
      { x: centre - 1, y: 62 - ridgeHeight(base.ridge, centre) - 0.05 },
      { x: 30, y: 6 },
    );
    const next = core.step?.(state, ctx()) as CannonState;
    expect(next.last?.end).toBe("ground");
  });

  it("a shell that leaves the arena is a miss without a crater", () => {
    const state = flying(startState(), "p1", { x: 99.5, y: 20 }, { x: 60, y: 0 });
    const next = core.step?.(state, ctx()) as CannonState;
    expect(next.last?.end).toBe("out");
    expect(next.craters).toEqual([]);
    expect(next.stage).toBe("beat");
  });

  it("ends a shell that never lands as a timeout", () => {
    const state = flying(
      startState(),
      "p1",
      { x: 50, y: -100000 },
      { x: 0, y: 0 },
      MAX_FLIGHT_STEPS + 1,
    );
    const next = core.step?.(state, ctx()) as CannonState;
    expect(next.last?.end).toBe("timeout");
  });

  it("is a draw after 10 shots each with no hit", () => {
    const base = flying(startState(3), "p2", { x: 70, y: 61.5 }, { x: 10, y: 30 });
    const almost: CannonState = { ...base, shots: { p1: MAX_SHOTS, p2: MAX_SHOTS - 1 } };
    const next = core.step?.(almost, ctx()) as CannonState;
    expect(next.draw).toBe(true);
    expect(core.outcome(next)).toEqual({ winner: "draw" });
    expect(core.actor(next)).toBeNull();
    const notYet = core.step?.({ ...almost, shots: { p1: 3, p2: 3 } }, ctx()) as CannonState;
    expect(core.outcome(notYet)).toBeNull();
  });

  it("does nothing more once the round is over", () => {
    const over = core.step?.(
      flying(startState(), "p1", { x: 89.5, y: 59.5 }, { x: 70, y: 0 }),
      ctx(),
    ) as CannonState;
    expect(core.step?.(over, ctx())).toBe(over);
  });

  it("counts the steps through flight and beat without changing the turn early", () => {
    const base = flying(startState(2), "p1", { x: 70, y: 61.5 }, { x: 10, y: 30 });
    const missed = core.step?.(base, ctx()) as CannonState;
    const mid = run(missed, BEAT_TICKS - 1);
    expect(mid.stage).toBe("beat");
    expect(mid.turn).toBe("p1");
  });
});

describe("cannon duel: illegal input", () => {
  it("accepts a stop only from the seat to move and only while a bar runs", () => {
    const state = startState();
    expect(core.isLegal(state, "p1", stop)).toBe(true);
    expect(core.isLegal(state, "p2", stop)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "fire" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    const power = core.apply(state, "p1", stop, ctx());
    expect(core.isLegal(power, "p1", stop)).toBe(true);
    const shot = core.apply(power, "p1", stop, ctx());
    expect(core.isLegal(shot, "p1", stop)).toBe(false);
    const beat = { ...state, stage: "beat" } as const;
    expect(core.isLegal(beat, "p1", stop)).toBe(false);
    const over = { ...state, stage: "over" } as const;
    expect(core.isLegal(over, "p1", stop)).toBe(false);
  });

  it("throws when apply is called with an illegal stop", () => {
    expect(() => core.apply(startState(), "p2", stop, ctx())).toThrow(/not legal/);
  });

  it("lists one legal action for the seat to move", () => {
    const state = startState();
    expect(core.legalActions?.(state, "p1")).toEqual([stop]);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
  });

  it("the runner drops a stop from the waiting seat and during flight", () => {
    const runner = createMatchRunner({ core, seed: 2, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 400 && runner.state().match.phase !== "playing"; i += 1) runner.tick();
    const turn = runner.state().game?.turn as Seat;
    const other: Seat = turn === "p1" ? "p2" : "p1";
    expect(runner.submit(other, stop)).toBe(false);
    expect(runner.submit(turn, stop)).toBe(true);
    runner.tick();
    expect(runner.submit(turn, stop)).toBe(true);
    expect(runner.submit(turn, stop)).toBe(false);
  });

  it("does not change the state it was given", () => {
    const state = startState();
    const frozen = JSON.stringify(state);
    core.apply(state, "p1", stop, ctx());
    core.step?.(state, ctx());
    expect(JSON.stringify(state)).toBe(frozen);
  });

  it("scores the winner of a round with one point", () => {
    const state = startState();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    const won = core.step?.(
      flying(state, "p2", { x: 89.5, y: 59.5 }, { x: 70, y: 0 }),
      ctx(),
    ) as CannonState;
    expect(core.score?.(won)).toEqual({ p1: 0, p2: 1 });
  });
});
