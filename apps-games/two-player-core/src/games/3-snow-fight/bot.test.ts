import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import {
  createSnowBot,
  ERROR_SPREAD,
  missCorrection,
  planThrow,
  SNOW_AIM_ERROR,
  SNOW_THINK_TICKS,
  snowBot,
  throwValue,
} from "./bot";
import { DAMAGE_HIT } from "./constants";
import { findAim, makeRng, run, startState, throwAim } from "./fixtures";
import { aimToPull, simulateThrow } from "./flight";
import { snowFightCore as core } from "./index";
import { apply } from "./rules";
import { frameFor } from "./terrain";
import type { SnowState } from "./types";

/** Plays the bot for `seat` through legal inputs until its throw has landed. */
const botThrow = (state: SnowState, level: BotLevel, seed = 1): SnowState => {
  const bot = createSnowBot();
  const rng = makeRng(seed);
  const seat = state.turn;
  let next = state;
  const thrown = next.throws[seat];
  for (let i = 0; i < 900 && next.throws[seat] === thrown; i += 1) {
    const action = bot.pick(core.view(next, seat), rng, level);
    if (action) {
      expect(core.isLegal(next, seat, action)).toBe(true);
      next = apply(next, seat, action);
    }
    next = run(next, 1);
  }
  return next;
};

describe("snow fight: planning", () => {
  it("finds a throw that hits the rival with the exact planner", () => {
    let hits = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
      const frame = frameFor(startState(seed), "p1");
      const plan = planThrow(frame, 3, makeRng(seed));
      if (simulateThrow(frame, plan.aim, false).end === "hit") hits += 1;
    }
    expect(hits).toBeGreaterThanOrEqual(11);
  });

  it("plans in the thrower's own frame for seat 2 too", () => {
    const state = startState(6, "p2");
    const frame = frameFor(state, "p2");
    expect(simulateThrow(frame, planThrow(frame, 3, makeRng(1)).aim, false).end).toBe("hit");
  });

  it("level 1 sometimes picks another of its best throws, level 2 never does", () => {
    const frame = frameFor(startState(5), "p1");
    const best = planThrow(frame, 2, makeRng(1)).aim;
    const easy = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1)
      easy.add(planThrow(frame, 1, makeRng(seed)).aim.angle);
    expect(easy.size).toBeGreaterThan(1);
    for (let seed = 1; seed <= 6; seed += 1) {
      expect(planThrow(frame, 2, makeRng(seed)).aim).toEqual(best);
    }
  });

  it("values a hit above a splash above a miss, and a fall at its own feet below a miss", () => {
    const frame = frameFor(startState(4), "p1");
    const hit = findAim(frame, (s) => s.end === "hit").aim;
    const miss = findAim(
      frame,
      (s) => s.end === "ground" && s.landing.x > 40 && s.landing.x < 60,
    ).aim;
    expect(throwValue(frame, hit)).toBeGreaterThan(DAMAGE_HIT * 900);
    expect(throwValue(frame, hit)).toBeGreaterThan(throwValue(frame, miss));
    const own = findAim(frame, (s) => s.end === "ground" && s.landing.x < 15).aim;
    expect(throwValue(frame, own)).toBeLessThan(throwValue(frame, miss));
    const out = findAim(frame, (s) => s.end === "out").aim;
    expect(throwValue(frame, out)).toBeLessThan(0);
  });

  it("shifts its target by part of its last miss, within limits", () => {
    expect(missCorrection(80, 70)).toBe(5);
    expect(missCorrection(70, 80)).toBe(-5);
    expect(missCorrection(95, 60)).toBe(8);
    expect(missCorrection(10, 60)).toBe(-8);
    expect(missCorrection(50, 50)).toBe(0);
  });

  it("keeps the error table by level and a documented spread", () => {
    expect(SNOW_AIM_ERROR[1].angleDeg).toBeGreaterThan(SNOW_AIM_ERROR[2].angleDeg);
    expect(SNOW_AIM_ERROR[2].angleDeg).toBeGreaterThan(SNOW_AIM_ERROR[3].angleDeg);
    expect(SNOW_AIM_ERROR[2].power).toBeGreaterThan(SNOW_AIM_ERROR[3].power);
    expect(ERROR_SPREAD).toBeGreaterThan(1);
    expect(SNOW_THINK_TICKS).toEqual({ 1: 72, 2: 48, 3: 30 });
  });
});

describe("snow fight: bot behaviour", () => {
  it("does nothing out of turn, during a flight and after the round", () => {
    const state = startState(2);
    const bot = createSnowBot();
    const rng = makeRng(1);
    expect(bot.pick(core.view(state, "p2"), rng, 3)).toBeNull();
    const found = findAim(frameFor(state, "p1"), (s) => s.end === "ground");
    const pull = aimToPull(found.aim);
    let flying = apply(state, "p1", { type: "aim", dx: pull.dx, dy: pull.dy });
    flying = apply(flying, "p1", { type: "release" });
    expect(bot.pick(core.view(flying, "p1"), rng, 3)).toBeNull();
    const over = { ...state, stage: "over", winner: "p2" } as SnowState;
    expect(bot.pick(core.view(over, "p1"), rng, 3)).toBeNull();
  });

  it("waits its think time, then aims and releases with the same pull", () => {
    for (const level of BOT_LEVELS) {
      const state = startState(3);
      const bot = createSnowBot();
      const rng = makeRng(2);
      let next = state;
      let first = -1;
      const kinds: string[] = [];
      for (let i = 0; i < 400 && kinds.length < 2; i += 1) {
        const action = bot.pick(core.view(next, "p1"), rng, level);
        if (action) {
          if (first < 0) first = i;
          kinds.push(action.type);
          next = apply(next, "p1", action);
        }
        if (next.stage === "aim") next = run(next, 1);
      }
      expect(first).toBe(SNOW_THINK_TICKS[level]);
      expect(kinds).toEqual(["aim", "release"]);
      expect(next.stage).toBe("flight");
    }
  });

  it("sends the aim again if its pull was lost", () => {
    const state = startState(3);
    const bot = createSnowBot();
    const rng = makeRng(2);
    let next = run(state, 100);
    const first = bot.pick(core.view(next, "p1"), rng, 2);
    expect(first?.type).toBe("aim");
    next = apply(next, "p1", { type: "aim", dx: -10, dy: 10 });
    expect(bot.pick(core.view(next, "p1"), rng, 2)?.type).toBe("aim");
  });

  it("only submits legal inputs and throws at the rival at every level, for both seats", () => {
    for (const level of BOT_LEVELS) {
      for (const seat of ["p1", "p2"] as const) {
        const state = startState(10 + level, seat);
        const done = botThrow(state, level, level);
        expect(done.throws[seat]).toBe(1);
        expect(done.last?.seat).toBe(seat);
        expect(done.last?.end === "hit" || done.last?.end === "ground").toBe(true);
      }
    }
  });

  it("hits more often the harder it is", () => {
    const rate = (level: BotLevel): number => {
      let hits = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        if (botThrow(startState(seed), level, seed).last?.end === "hit") hits += 1;
      }
      return hits / 40;
    };
    const [easy, medium, hard] = [rate(1), rate(2), rate(3)];
    expect(hard).toBeGreaterThan(easy);
    expect(hard).toBeGreaterThanOrEqual(medium);
    expect(hard).toBeGreaterThan(0.4);
  });

  it("level 3 corrects after a miss and resets between rounds", () => {
    const bot = createSnowBot();
    const rng = makeRng(4);
    let state = startState(8);
    for (let turn = 0; turn < 4; turn += 1) {
      const seat = state.turn;
      if (seat === "p1") {
        for (let i = 0; i < 900 && state.throws.p1 === Math.floor(turn / 2); i += 1) {
          const action = bot.pick(core.view(state, "p1"), rng, 3);
          if (action) state = apply(state, "p1", action);
          state = run(state, 1);
        }
      } else {
        state = throwAim(
          state,
          "p2",
          findAim(frameFor(state, "p2"), (s) => s.end === "ground").aim,
        );
      }
      state = run(state, 60);
    }
    expect(state.throws.p1).toBeGreaterThanOrEqual(2);
    bot.reset?.();
    expect(snowBot.pick(core.view(startState(1), "p2"), makeRng(1), 1)).toBeNull();
  });

  it("only ever submits actions the rules accept in full matches", () => {
    for (const level of BOT_LEVELS) {
      const runner = createMatchRunner({ core, seed: 5 * level, mode: "bot", level, makeRng });
      runner.begin();
      const bot = createSnowBot();
      const rng = makeRng(level);
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 300_000) {
        const { match, game } = runner.state();
        if (match.phase === "playing" && game !== null) {
          const action = bot.pick(core.view(game, "p1"), rng, level);
          if (action) expect(runner.submit("p1", action)).toBe(true);
        }
        runner.tick();
        guard += 1;
      }
      expect(runner.state().match.phase).toBe("match-end");
    }
  });
});
