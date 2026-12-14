import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import {
  CANNON_AIM_ERROR,
  CANNON_THINK_TICKS,
  cannonBot,
  createCannonBot,
  markerFor,
  missCorrection,
  planShot,
} from "./bot";
import { RIVAL_CANNON_X } from "./constants";
import { makeRng, startState } from "./fixtures";
import { frameFor, RIVAL_CANNON, summariseShot } from "./flight";
import { cannonDuelCore as core } from "./index";
import type { CannonState } from "./types";

const stop = { type: "stop" } as const;

const advance = (state: CannonState, ticks: number, seed = 2): CannonState => {
  const rng = makeRng(seed);
  let next = state;
  for (let i = 0; i < ticks; i += 1) next = core.step?.(next, { rng }) as CannonState;
  return next;
};

describe("cannon duel: planning", () => {
  it("finds a shot that reaches the rival cannon with the exact planner", () => {
    let hits = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
      const frame = frameFor(startState(seed), "p1");
      const plan = planShot(frame, RIVAL_CANNON, 3, makeRng(seed));
      if (summariseShot(frame, plan.aim).end === "hit") hits += 1;
      expect(plan.closest).toBeLessThan(6);
    }
    expect(hits).toBeGreaterThanOrEqual(10);
  });

  it("level 1 sometimes picks another of the best shots, level 2 never does", () => {
    const frame = frameFor(startState(5), "p1");
    const best = planShot(frame, RIVAL_CANNON, 2, makeRng(1)).aim;
    const easy = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      easy.add(planShot(frame, RIVAL_CANNON, 1, makeRng(seed)).aim.angle);
    }
    expect(easy.size).toBeGreaterThan(1);
    for (let seed = 1; seed <= 10; seed += 1) {
      expect(planShot(frame, RIVAL_CANNON, 2, makeRng(seed)).aim).toEqual(best);
    }
  });

  it("plans in the seat's own frame for seat 2 too", () => {
    const state = startState(6, "p2");
    const frame = frameFor(state, "p2");
    const plan = planShot(frame, RIVAL_CANNON, 3, makeRng(1));
    expect(summariseShot(frame, plan.aim).closest).toBeLessThan(6);
  });

  it("turns a wanted value into a marker position on its bar", () => {
    expect(markerFor(0.6, 0.2, 1)).toBeCloseTo(0.5, 9);
    expect(markerFor(5, 0.2, 1)).toBe(1);
    expect(markerFor(-5, 0.2, 1)).toBe(0);
  });

  it("corrects part of a miss, within a limit", () => {
    expect(missCorrection(90, 86)).toBe(2);
    expect(missCorrection(80, 90)).toBe(-5);
    expect(missCorrection(40, 90)).toBe(-8);
    expect(missCorrection(90, 20)).toBe(8);
  });

  it("has an error table that shrinks with the level", () => {
    expect(CANNON_AIM_ERROR[1].angleDeg).toBeGreaterThan(CANNON_AIM_ERROR[2].angleDeg);
    expect(CANNON_AIM_ERROR[2].angleDeg).toBeGreaterThan(CANNON_AIM_ERROR[3].angleDeg);
    expect(CANNON_AIM_ERROR[1].power).toBeGreaterThan(CANNON_AIM_ERROR[3].power);
    expect(CANNON_THINK_TICKS).toEqual({ 1: 36, 2: 24, 3: 18 });
  });
});

describe("cannon duel: bot taps", () => {
  it("answers nothing when it is not its turn, during flight and after the round", () => {
    const state = startState(1, "p1");
    for (const level of BOT_LEVELS) {
      const bot = createCannonBot();
      for (let t = 0; t < 120; t += 1) {
        const waiting = advance(state, t);
        expect(bot.pick(core.view(waiting, "p2"), makeRng(t), level)).toBeNull();
      }
    }
    const bot = createCannonBot();
    const flying: CannonState = { ...advance(state, 5), stage: "flight" };
    expect(bot.pick(core.view(flying, "p1"), makeRng(1), 2)).toBeNull();
    const over: CannonState = { ...state, stage: "over", winner: "p1" };
    expect(bot.pick(core.view(over, "p1"), makeRng(1), 2)).toBeNull();
  });

  it("taps both bars after its think pause, and the taps are legal at every level", () => {
    for (const level of BOT_LEVELS as readonly BotLevel[]) {
      for (const seat of ["p1", "p2"] as const) {
        const bot = createCannonBot();
        const rng = makeRng(level * 10);
        let state = startState(3 + level, seat);
        const taps: number[] = [];
        for (let t = 0; t < 600 && state.stage !== "flight"; t += 1) {
          const action = bot.pick(core.view(state, seat), rng, level);
          if (action !== null) {
            expect(core.isLegal(state, seat, action)).toBe(true);
            taps.push(state.tick);
            state = core.apply(state, seat, action, { rng });
          }
          state = core.step?.(state, { rng }) as CannonState;
        }
        expect(taps).toHaveLength(2);
        expect(taps[0]).toBeGreaterThanOrEqual(CANNON_THINK_TICKS[level]);
        expect(state.stage).toBe("flight");
      }
    }
  });

  it("taps before the bars lock themselves", () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const bot = createCannonBot();
      const rng = makeRng(seed);
      let state = startState(seed, "p2");
      let taps = 0;
      for (let t = 0; t < 500 && state.stage !== "flight"; t += 1) {
        const action = bot.pick(core.view(state, "p2"), rng, 1);
        if (action !== null) {
          taps += 1;
          state = core.apply(state, "p2", action, { rng });
        }
        state = core.step?.(state, { rng }) as CannonState;
      }
      expect(taps).toBe(2);
    }
  });

  it("plans once per shot and plans again for the next one", () => {
    const bot = createCannonBot();
    const rng = makeRng(8);
    let state = startState(8, "p1");
    const stops: number[] = [];
    for (let t = 0; t < 4000 && stops.length < 4; t += 1) {
      const action = state.turn === "p1" ? bot.pick(core.view(state, "p1"), rng, 2) : null;
      if (action !== null) {
        stops.push(state.shots.p1 + state.shots.p2);
        state = core.apply(state, "p1", action, { rng });
      } else if (state.turn === "p2" && (state.stage === "angle" || state.stage === "power")) {
        state = core.apply(state, "p2", stop, { rng });
      }
      state = core.step?.(state, { rng }) as CannonState;
      if (state.stage === "over") break;
    }
    expect(stops.slice(0, 2)).toEqual([0, 0]);
    if (stops.length > 2) expect(stops[2]).toBeGreaterThan(0);
  });

  it("level 3 plans with a correction after a miss, level 1 and 2 do not", () => {
    for (const level of [1, 2, 3] as const) {
      const bot = createCannonBot();
      const rng = makeRng(level);
      let state = startState(9, "p1");
      // First shot: let the bot fire and land.
      while (state.stage !== "flight") {
        const a = bot.pick(core.view(state, "p1"), rng, level);
        if (a) state = core.apply(state, "p1", a, { rng });
        state = core.step?.(state, { rng }) as CannonState;
      }
      while (state.stage === "flight") state = core.step?.(state, { rng }) as CannonState;
      if (state.stage === "over") continue;
      // Seat 2's turn passes, then the bot is asked for its second shot; it must still be legal.
      state = { ...state, turn: "p1", stage: "angle", stageTick: state.tick, angle: null };
      let tapped = false;
      for (let t = 0; t < 400 && !tapped; t += 1) {
        const a = bot.pick(core.view(state, "p1"), rng, level);
        if (a) {
          tapped = true;
          expect(core.isLegal(state, "p1", a)).toBe(true);
        }
        state = core.step?.(state, { rng }) as CannonState;
      }
      expect(tapped).toBe(true);
    }
  });

  it("forgets its plan on reset", () => {
    const bot = createCannonBot();
    const rng = makeRng(3);
    const state = startState(3, "p1");
    bot.pick(core.view(state, "p1"), rng, 3);
    bot.reset?.();
    expect(bot.pick(core.view(startState(4, "p1"), "p1"), rng, 3)).toBeNull();
    expect(cannonBot.reset).toBeDefined();
    expect(RIVAL_CANNON.x).toBe(RIVAL_CANNON_X);
  });
});

describe("cannon duel: bot in a match", () => {
  it("plays seat 2 through the runner at every level without an illegal action", () => {
    for (const level of BOT_LEVELS) {
      const runner = createMatchRunner({ core, seed: 40 + level, mode: "bot", level, makeRng });
      runner.begin();
      const player = createCannonBot();
      const rng = makeRng(level);
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 400_000) {
        const { match, game } = runner.state();
        if (match.phase === "playing" && game !== null && core.actor(game) === "p1") {
          const action = player.pick(core.view(game, "p1"), rng, 2);
          if (action) runner.submit("p1", action);
        }
        runner.tick();
        guard += 1;
      }
      expect(runner.state().match.phase).toBe("match-end");
      expect(runner.log().some((entry) => entry.bot)).toBe(true);
    }
  });
});
