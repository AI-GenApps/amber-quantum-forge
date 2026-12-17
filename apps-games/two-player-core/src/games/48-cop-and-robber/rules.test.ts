import { describe, expect, it } from "vitest";
import { buildSequence, fillCoins, nextCoin } from "./coins";
import {
  CATCH_R,
  COIN_GAP,
  COIN_RESPAWN_TICKS,
  CONE_HALF,
  CONE_LEN,
  COP_START,
  LEG_TICKS,
  MAX_COINS,
  PLANT_R,
  PLANTS,
  ROBBER_SLOWED,
  ROBBER_SPEED,
  ROBBER_START,
  SWAP_TICKS,
  TURN_PER_STEP,
} from "./constants";
import { fresh, makeRng, place, send, stick, wait } from "./helpers.testkit";
import { core, metadata } from "./index";
import { blockedByPlant, distance, foldAngle, inCone, resolveActor, turnToward } from "./motion";
import { stickToWorld } from "./rules";
import type { ChaseState } from "./types";

/** A state with no coins on the floor, for tests of movement and catches alone. */
const empty = (state: ChaseState = fresh()): ChaseState => ({ ...state, coins: [], respawn: [] });

/** Plays the first leg out to its end by the clock, actors far apart and still. */
const timeUp = (state: ChaseState): ChaseState => wait(empty(state), LEG_TICKS);

describe("48 cop and robber: setup", () => {
  it("starts the robber top left, the cop bottom right, four coins down, nobody scored", () => {
    const state = fresh();
    expect(state.phase).toBe("run");
    expect(state.leg).toBe(1);
    expect(state.robberSeat).toBe("p1");
    expect(state.robber).toEqual({ ...ROBBER_START, vx: 0, vy: 0 });
    expect(state.cop).toEqual({ ...COP_START, vx: 0, vy: 0 });
    expect(state.coins).toHaveLength(MAX_COINS);
    expect(state.totals).toEqual({ p1: 0, p2: 0 });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("describes the match: one scoring match, real time, physics archetype", () => {
    expect(core.id).toBe("48-cop-and-robber");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 48,
      slug: "cop-and-robber",
      name: "Cop and Robber",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("makes the first seat the robber", () => {
    expect(fresh(1, "p2").robberSeat).toBe("p2");
  });

  it("is deterministic: the same seed and inputs give the same round", () => {
    expect(fresh(5)).toEqual(fresh(5));
    expect(fresh(5).sequence).not.toEqual(fresh(6).sequence);
    const play = () => wait(stick(stick(fresh(5), "p1", 0.5, 1), "p2", -1, 0.2), 500);
    expect(play()).toEqual(play());
  });

  it("places every coin clear of the plants and both actors", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const state = fresh(seed);
      expect(state.sequence.length).toBeGreaterThan(30);
      for (const coin of state.coins) {
        for (const plant of PLANTS) {
          expect(distance(coin, plant) - PLANT_R).toBeGreaterThanOrEqual(COIN_GAP);
        }
        expect(distance(coin, state.robber)).toBeGreaterThanOrEqual(COIN_GAP);
        expect(distance(coin, state.cop)).toBeGreaterThanOrEqual(COIN_GAP);
      }
    }
  });
});

describe("48 cop and robber: coins", () => {
  it("skips spots too close to an actor or to a coin, and returns null when none is free", () => {
    const spots = [
      { x: 20, y: 20 },
      { x: 60, y: 60 },
    ];
    expect(nextCoin(spots, 0, [], [{ x: 22, y: 20 }])).toEqual({
      coin: { x: 60, y: 60 },
      cursor: 0,
    });
    expect(nextCoin(spots, 0, [{ x: 60, y: 62 }], [{ x: 22, y: 20 }])).toBeNull();
  });

  it("fills the floor up to the limit less the replacements still to come", () => {
    const sequence = buildSequence(makeRng(3));
    const far = [{ x: 0, y: 0 }];
    expect(fillCoins(sequence, 0, [], far, 0).coins).toHaveLength(MAX_COINS);
    expect(fillCoins(sequence, 0, [], far, 3).coins).toHaveLength(1);
    expect(fillCoins([], 0, [], far, 0).coins).toHaveLength(0);
  });

  it("gives the robber a coin on touch and puts a new one down 0.6 s later", () => {
    const base = fresh();
    const target = base.coins[0] ?? { x: 0, y: 0 };
    const state = place({ ...base, coins: [target] }, target, COP_START);
    const picked = wait(state, 1);
    expect(picked.legCoins).toBe(1);
    expect(picked.coins).toHaveLength(0);
    expect(core.score?.(picked)).toEqual({ p1: 1, p2: 0 });
    const waiting = wait(picked, COIN_RESPAWN_TICKS - 2);
    expect(waiting.coins).toHaveLength(0);
    expect(wait(waiting, 2).coins).toHaveLength(1);
  });

  it("keeps trying to place a replacement while no spot is free", () => {
    const base = fresh();
    const pinned: ChaseState = {
      ...base,
      coins: [],
      respawn: [1],
      sequence: [{ x: base.robber.x, y: base.robber.y }],
    };
    const stuck = wait(pinned, 3);
    expect(stuck.coins).toHaveLength(0);
    expect(stuck.respawn).toEqual([0]);
  });

  it("never lets a coin count for the cop's own movement", () => {
    const base = fresh();
    const target = base.coins[0] ?? { x: 0, y: 0 };
    const state = place({ ...base, coins: [target] }, { x: 5, y: 5 }, target);
    expect(wait(state, 3).legCoins).toBe(0);
  });
});

describe("48 cop and robber: the stick", () => {
  it("turns a seat's stick into the world frame: seat 2 sits half a turn round", () => {
    expect(stickToWorld("p1", 0, 1)).toEqual({ x: 0, y: -1 });
    expect(stickToWorld("p2", 1, 0)).toEqual({ x: -1, y: 0 });
    expect(stickToWorld("p2", 0, 1)).toEqual({ x: -0, y: 1 });
  });

  it("clamps each axis and the length to 1", () => {
    const long = stickToWorld("p1", 5, 5);
    expect(Math.hypot(long.x, long.y)).toBeCloseTo(1, 9);
    expect(stickToWorld("p1", -9, 0)).toEqual({ x: -1, y: -0 });
    expect(stickToWorld("p2", 0.3, 0.4)).toEqual({ x: -0.3, y: 0.4 });
  });

  it("stores a steer and zeroes it on a release", () => {
    const steered = stick(fresh(), "p1", 0.5, 0.5);
    expect(steered.sticks.p1).toEqual({ x: 0.5, y: -0.5 });
    expect(steered.sticks.p2).toEqual({ x: 0, y: 0 });
    expect(send(steered, "p1", { type: "release" }).sticks.p1).toEqual({ x: 0, y: 0 });
  });

  it("rejects input that is not a finite steer or a release from the sending seat", () => {
    const state = fresh();
    const bad: unknown[] = [
      null,
      undefined,
      "steer",
      {},
      { type: "steer", x: Number.NaN, y: 0 },
      { type: "steer", x: 0, y: Number.POSITIVE_INFINITY },
      { type: "steer", x: "1", y: 0 },
      { type: "jump" },
      { type: "steer", seat: "p3", x: 0, y: 0 },
    ];
    for (const action of bad) expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", seat: "p2", x: 0, y: 0 })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "steer", seat: "p2", x: 0, y: 0 })).toBe(true);
    expect(core.isLegal(state, "p1" as never, { type: "release" })).toBe(true);
    expect(core.isLegal(state, "p3" as never, { type: "release" })).toBe(false);
    expect(() =>
      core.apply(state, "p1", { type: "steer", x: Number.NaN, y: 0 }, { rng: makeRng(1) }),
    ).toThrow(/cannot send steer/);
  });

  it("accepts input during the swap pause and refuses it once the match is decided", () => {
    const swapping = wait(place(empty(), { x: 20, y: 20 }, { x: 22, y: 20 }), 1);
    expect(swapping.phase).toBe("swap");
    expect(core.isLegal(swapping, "p1", { type: "release" })).toBe(true);
    const done: ChaseState = { ...swapping, phase: "done", result: "p1" };
    expect(core.isLegal(done, "p1", { type: "release" })).toBe(false);
    expect(core.actor(done)).toBeNull();
  });
});

describe("48 cop and robber: movement", () => {
  const open = (): ChaseState => empty(place(fresh(), { x: 14, y: 80 }, { x: 90, y: 80 }));

  it("moves the robber at 34 units per second and the cop at 35", () => {
    const state = wait(stick(stick(open(), "p1", 0, -1), "p2", 0, 1), 30);
    expect(state.robber.y).toBeCloseTo(80 + 17, 5); // seat 1's down is world down
    expect(state.cop.y).toBeCloseTo(80 + 17.5, 5);
    expect(state.robber.vy).toBeCloseTo(ROBBER_SPEED, 5);
  });

  it("slows the robber inside the light", () => {
    const lamp = { ...place(open(), { x: 60, y: 80 }, { x: 40, y: 80 }), aim: 0 };
    const lit = wait(stick(lamp, "p1", 1, 0), 30);
    expect(lit.robber.x).toBeCloseTo(60 + ROBBER_SLOWED / 2, 5);
    const dark = wait(stick({ ...lamp, aim: Math.PI }, "p1", 1, 0), 30);
    expect(dark.robber.x).toBeCloseTo(60 + ROBBER_SPEED / 2, 5);
  });

  it("stops actors at the walls", () => {
    const state = wait(stick(stick(open(), "p1", -1, 0), "p2", -1, 0), 300);
    expect(state.robber.x).toBe(4);
    expect(state.cop.x).toBe(95);
  });

  it("keeps actors out of the plants", () => {
    const state = place(empty(), { x: 50, y: 14 }, { x: 90, y: 80 });
    const pushed = wait(stick(state, "p2", 0, 1), 120); // seat 2's up is world down
    expect(distance(pushed.robber, PLANTS[0])).toBeGreaterThanOrEqual(PLANT_R + 4 - 1e-6);
    const inside = resolveActor({ x: 50, y: 36 }, 4);
    expect(distance(inside, PLANTS[0])).toBeGreaterThanOrEqual(PLANT_R + 4 - 1e-6);
  });

  it("turns the cop's light toward the stick at 270 degrees per second, and not on a still stick", () => {
    const state = { ...open(), aim: 0 };
    const turned = wait(stick(state, "p2", 0, 1), 10); // world down: +PI/2
    expect(turned.aim).toBeCloseTo(10 * TURN_PER_STEP, 9);
    const still = wait(send(turned, "p2", { type: "release" }), 10);
    expect(still.aim).toBe(turned.aim);
    expect(wait(stick(state, "p2", 0, 1), 60).aim).toBeCloseTo(Math.PI / 2, 9);
  });
});

describe("48 cop and robber: geometry", () => {
  it("folds angles and turns the short way", () => {
    expect(foldAngle(3 * Math.PI)).toBeCloseTo(Math.PI, 9);
    expect(foldAngle(-3 * Math.PI)).toBeCloseTo(-Math.PI, 9);
    expect(foldAngle(0.5)).toBe(0.5);
    expect(turnToward(0, 1, 0.25)).toBe(0.25);
    expect(turnToward(0, -1, 0.25)).toBe(-0.25);
    expect(turnToward(0, 0.1, 0.25)).toBe(0.1);
    expect(turnToward(3, -3, 0.5)).toBe(-3);
    expect(turnToward(3, -2.5, 0.1)).toBeCloseTo(3.1, 9);
  });

  it("tells whether a point is lit", () => {
    const at = { x: 50, y: 80 };
    expect(inCone(at, 0, { x: 60, y: 80 }, CONE_HALF, CONE_LEN)).toBe(true);
    expect(inCone(at, 0, { x: 60 + CONE_LEN, y: 80 }, CONE_HALF, CONE_LEN)).toBe(false);
    expect(inCone(at, 0, { x: 60, y: 90 }, CONE_HALF, CONE_LEN)).toBe(false);
    expect(inCone(at, 0, at, CONE_HALF, CONE_LEN)).toBe(true);
  });

  it("tells whether a plant sits between two points", () => {
    expect(blockedByPlant({ x: 50, y: 10 }, { x: 50, y: 60 })).toBe(true);
    expect(blockedByPlant({ x: 5, y: 10 }, { x: 5, y: 60 })).toBe(false);
    expect(blockedByPlant({ x: 50, y: 10 }, { x: 50, y: 10 })).toBe(false);
  });
});

describe("48 cop and robber: catches, legs and the winner", () => {
  const caught = (): ChaseState => {
    const base = fresh();
    const withCoins = { ...base, legCoins: 3 };
    return wait(place(withCoins, { x: 30, y: 80 }, { x: 30 + CATCH_R - 1, y: 80 }), 1);
  };

  it("ends the leg at once on a catch and gives the cop the robber's coins", () => {
    const state = caught();
    expect(state.phase).toBe("swap");
    expect(state.swapLeft).toBe(SWAP_TICKS);
    expect(state.totals).toEqual({ p1: 0, p2: 3 });
    expect(state.legs).toEqual([{ robber: "p1", coins: 3, caught: true }]);
    expect(core.outcome(state)).toBeNull();
  });

  it("lets the robber keep its coins when the time runs out", () => {
    const state = wait(place({ ...fresh(), legCoins: 2 }, { x: 14, y: 14 }, { x: 86, y: 146 }), 0);
    const ended = wait(empty(state), LEG_TICKS);
    expect(ended.phase).toBe("swap");
    expect(ended.totals).toEqual({ p1: 2, p2: 0 });
    expect(ended.legs[0]).toEqual({ robber: "p1", coins: 2, caught: false });
  });

  it("counts a robber who touches the cop's reach exactly at the catch distance as safe", () => {
    const state = wait(place(empty(), { x: 30, y: 80 }, { x: 30 + CATCH_R, y: 80 }), 1);
    expect(state.phase).toBe("run");
  });

  it("swaps the roles after the pause and starts leg 2 in the corners with the same coins", () => {
    const first = fresh(4);
    const swapping = caught();
    const paused = wait(swapping, SWAP_TICKS - 1);
    expect(paused.phase).toBe("swap");
    const second = wait(paused, 1);
    expect(second.phase).toBe("run");
    expect(second.leg).toBe(2);
    expect(second.robberSeat).toBe("p2");
    expect(second.robber).toEqual({ ...ROBBER_START, vx: 0, vy: 0 });
    expect(second.cop).toEqual({ ...COP_START, vx: 0, vy: 0 });
    expect(second.legCoins).toBe(0);
    expect(second.legTick).toBe(0);
    expect(second.totals).toEqual({ p1: 0, p2: 3 });
    expect(second.coins).toEqual(fresh(1).coins);
    expect(first.sequence).toHaveLength(second.sequence.length);
  });

  it("gives the swapped cop's coins to the seat that caught in leg 2, and decides the match", () => {
    const second = wait(caught(), SWAP_TICKS);
    const grabbing = place({ ...second, legCoins: 1 }, { x: 40, y: 80 }, { x: 45, y: 80 });
    const done = wait(grabbing, 1);
    expect(done.phase).toBe("done");
    expect(done.totals).toEqual({ p1: 1, p2: 3 });
    expect(done.result).toBe("p2");
    expect(core.outcome(done)).toEqual({ winner: "p2" });
    expect(core.actor(done)).toBeNull();
    expect(wait(done, 5)).toBe(done);
  });

  it("makes the seat with more coins in total the winner", () => {
    const lastLeg: ChaseState = {
      ...empty(),
      leg: 2,
      robberSeat: "p2",
      totals: { p1: 2, p2: 0 },
    };
    const done = wait(lastLeg, LEG_TICKS);
    expect(done.phase).toBe("done");
    expect(done.totals).toEqual({ p1: 2, p2: 0 });
    expect(core.outcome(done)).toEqual({ winner: "p1" });
  });

  it("calls equal totals a drawn match", () => {
    const first = timeUp(fresh());
    expect(first.phase).toBe("swap");
    const second = wait({ ...empty(), leg: 2, robberSeat: "p2" }, LEG_TICKS);
    expect(second.totals).toEqual({ p1: 0, p2: 0 });
    expect(second.result).toBe("draw");
    expect(core.outcome(second)).toEqual({ winner: "draw" });
  });

  it("shows banked coins plus the robber's running coins as the score", () => {
    const state = { ...fresh(), legCoins: 2, totals: { p1: 1, p2: 4 } };
    expect(core.score?.(state)).toEqual({ p1: 3, p2: 4 });
    expect(core.score?.({ ...state, phase: "swap" })).toEqual({ p1: 1, p2: 4 });
  });
});

describe("48 cop and robber: views", () => {
  it("shows seat 1 the room as it is and seat 2 the room turned half a turn", () => {
    const state = stick(fresh(2), "p2", 1, 0);
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    expect(v1.role).toBe("robber");
    expect(v2.role).toBe("cop");
    expect(v1.me).toEqual(state.robber);
    expect(v1.rival).toEqual(state.cop);
    expect(v2.me.x).toBe(100 - state.cop.x);
    expect(v2.me.y).toBe(160 - state.cop.y);
    expect(v2.rival.x).toBe(100 - state.robber.x);
    expect(v2.coins[0]?.x).toBe(100 - (state.coins[0]?.x ?? 0));
    expect(v2.plants).toEqual([
      { x: 50, y: 160 - 36 },
      { x: 50, y: 160 - 124 },
    ]);
    expect(v2.cone.x).toBe(v2.me.x);
    expect(v2.cone.aim).toBeCloseTo(foldAngle(state.aim + Math.PI), 9);
    expect(v1.cone.aim).toBe(state.aim);
    expect(v2.stick).toEqual({ x: 1, y: 0 });
    expect(v1.cone.half).toBe(CONE_HALF);
    expect(v1.cone.length).toBe(CONE_LEN);
  });

  it("turns the velocities for seat 2, counts the timer down and shows totals per seat", () => {
    const state = wait(stick(stick(fresh(), "p1", 0, 1), "p2", 0, 1), 10);
    const v2 = core.view(state, "p2");
    expect(v2.me.vy).toBeCloseTo(0 - state.cop.vy, 9);
    expect(v2.legTicksLeft).toBe(LEG_TICKS - 10);
    expect(v2.tick).toBe(10);
    const banked = { ...state, legCoins: 2, totals: { p1: 0, p2: 1 } };
    expect(core.view(banked, "p1").totals).toEqual({ you: 2, rival: 1 });
    expect(core.view(banked, "p2").totals).toEqual({ you: 1, rival: 2 });
    expect(core.view({ ...banked, phase: "swap", swapLeft: 7 }, "p1").legTicksLeft).toBe(0);
    expect(core.view({ ...banked, phase: "swap", swapLeft: 7 }, "p1").swapLeft).toBe(7);
  });
});
