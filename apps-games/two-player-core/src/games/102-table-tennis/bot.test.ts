import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { HOME_X, HOME_Y, RACKET_SPEED, TABLE_WIDTH } from "./constants";
import { createTennisBot, core as tableTennisCore } from "./index";
import { afterHit, candidatePlans, hitNormal, type Plan, scorePlan, TENNIS_LEVELS } from "./plan";
import { freshState, input, makeRng, rally, step } from "./test-helpers";
import type { TennisState, TennisView } from "./types";

/** Fifty matches are quick alone but slow on a loaded machine, so the limit is generous. */
const SIM_TIMEOUT = 300_000;

const core = tableTennisCore;

const viewWith = (patch: Partial<TennisView> = {}): TennisView => ({
  ...core.view(rally({ x: 50, y: 40, vx: 0, vy: 80 }, { lastHitter: "p2" }), "p1"),
  ...patch,
});

/** Plays one match with a bot in each seat, checking every action against the rules first. */
const playMatch = (seed: number, levels: Record<"p1" | "p2", BotLevel>) => {
  const rng = makeRng(seed);
  const botRng = makeRng(seed + 1);
  const bots = { p1: createTennisBot(), p2: createTennisBot() };
  let state = freshState(seed);
  let illegal = 0;
  let moves = 0;
  for (let i = 0; i < 20_000 && core.outcome(state) === null; i += 1) {
    for (const seat of ["p1", "p2"] as const) {
      const action = bots[seat].pick(core.view(state, seat), botRng, levels[seat]);
      if (action === null) continue;
      if (!core.isLegal(state, seat, action)) {
        illegal += 1;
        continue;
      }
      moves += 1;
      state = core.apply(state, seat, action, { rng });
    }
    state = core.step?.(state, { rng }) ?? state;
  }
  return { state, illegal, moves };
};

describe("102 Table Tennis bot", () => {
  it("only ever sends legal inputs at all three levels", () => {
    for (const level of BOT_LEVELS) {
      for (const seed of [1, 2, 3]) {
        const result = playMatch(seed, { p1: level, p2: level });
        expect(result.illegal).toBe(0);
        expect(result.moves).toBeGreaterThan(100);
        expect(core.outcome(result.state)).not.toBeNull();
      }
    }
  });

  it("goes home when no ball is in play or the ball is leaving", () => {
    const bot = createTennisBot();
    const rng = makeRng(1);
    const none = bot.pick(core.view(freshState(), "p1"), rng, 3);
    expect(none).toEqual({ type: "move", x: HOME_X, y: HOME_Y });
    const leaving = bot.pick(
      core.view(rally({ x: 20, y: 70, vx: 0, vy: -90 }, { lastHitter: "p1" }), "p1"),
      rng,
      3,
    );
    expect(leaving).toEqual({ type: "move", x: HOME_X, y: HOME_Y });
  });

  it("moves under the ball's path when it comes toward the bot", () => {
    const bot = createTennisBot();
    const rng = makeRng(1);
    let state: TennisState = rally({ x: 80, y: 40, vx: 0, vy: 90 }, { lastHitter: "p2" });
    let last = null as null | { x: number; y: number };
    for (let i = 0; i < 30; i += 1) {
      const view = core.view(state, "p1");
      const action = bot.pick(view, rng, 3);
      if (action?.type === "move") last = action;
      if (action) state = core.apply(state, "p1", action, { rng });
      state = core.step?.(state, { rng }) ?? state;
    }
    expect(last?.x).toBeGreaterThan(65);
    expect(last?.x).toBeLessThanOrEqual(TABLE_WIDTH);
    expect(state.rackets.p1.x).toBeGreaterThan(HOME_X + 10);
  });

  it("learns of a new path later at the easy level than at the hard level", () => {
    const reactionSteps = (level: BotLevel): number => {
      const bot = createTennisBot();
      const rng = makeRng(2);
      let state: TennisState = rally({ x: 90, y: 20, vx: 0, vy: 90 }, { lastHitter: "p2" });
      for (let i = 0; i < 60; i += 1) {
        const view = core.view(state, "p1");
        const action = bot.pick(view, rng, level);
        if (action?.type === "move" && action.x > 70) return i;
        state = step(state);
      }
      return 60;
    };
    expect(reactionSteps(1)).toBeGreaterThan(reactionSteps(3));
    expect(reactionSteps(3)).toBeGreaterThanOrEqual(TENNIS_LEVELS[3].delay);
    expect(reactionSteps(1)).toBeGreaterThanOrEqual(TENNIS_LEVELS[1].delay);
  });

  it("chases a ball that has already passed its meeting row", () => {
    const bot = createTennisBot();
    const rng = makeRng(3);
    const base = core.view(rally({ x: 30, y: 145, vx: 0, vy: 8 }, { lastHitter: "p2" }), "p1");
    let late = null as ReturnType<typeof bot.pick>;
    for (let tick = 0; tick < 30; tick += 1) late = bot.pick({ ...base, tick }, rng, 2);
    expect(late).toMatchObject({ type: "move" });
    expect(late?.type === "move" ? late.x : -1).toBeGreaterThan(25);
    expect(late?.type === "move" ? late.x : 99).toBeLessThan(35);
    expect(late?.type === "move" ? late.y : 0).toBeGreaterThanOrEqual(128);
  });

  it("swings through the ball when it is close, faster than a plain meeting", () => {
    const bot = createTennisBot();
    const rng = makeRng(4);
    let state = rally({ x: 50, y: 100, vx: 0, vy: 90 }, { lastHitter: "p2" });
    state = {
      ...state,
      rackets: { ...state.rackets, p1: { ...state.rackets.p1, x: 50, y: 130, tx: 50, ty: 130 } },
    };
    let peak = 0;
    for (let i = 0; i < 40; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action) state = core.apply(state, "p1", action, { rng });
      state = step(state);
      peak = Math.max(peak, Math.hypot(state.rackets.p1.vx, state.rackets.p1.vy));
    }
    expect(peak).toBeGreaterThan(100);
    expect(peak).toBeLessThanOrEqual(RACKET_SPEED + 0.001);
    expect(state.rallyHits).toBeGreaterThanOrEqual(1);
  });

  it("never swings at the easy level: its racket just meets the ball", () => {
    const bot = createTennisBot();
    const rng = makeRng(5);
    let state = rally({ x: 50, y: 100, vx: 0, vy: 90 }, { lastHitter: "p2" });
    let peak = 0;
    for (let i = 0; i < 80; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 1);
      if (action) state = core.apply(state, "p1", action, { rng });
      state = step(state);
      if (state.rallyHits > 0) break;
      peak = Math.max(peak, Math.abs(state.rackets.p1.vy));
    }
    expect(TENNIS_LEVELS[1].swing).toBe(false);
    expect(peak).toBeLessThan(RACKET_SPEED + 1);
  });

  it("forgets what it saw on reset", () => {
    const bot = createTennisBot();
    const rng = makeRng(6);
    const view = core.view(rally({ x: 40, y: 30, vx: 0, vy: 80 }, { lastHitter: "p2" }), "p1");
    const first = bot.pick(view, rng, 3);
    bot.reset?.();
    const again = bot.pick(view, makeRng(6), 3);
    expect(again).toEqual(first);
  });

  it("beats the easy bot nearly every time, in either seat", () => {
    const hardFirst = runBotMatches({
      core,
      makeRng,
      matches: 20,
      levels: { p1: 3, p2: 1 },
      seatOneBot: createTennisBot(),
    });
    const hardSecond = runBotMatches({
      core,
      makeRng,
      matches: 20,
      levels: { p1: 1, p2: 3 },
      seatOneBot: createTennisBot(),
    });
    expect(hardFirst.wins.p1).toBeGreaterThan(hardFirst.wins.p2 * 3);
    expect(hardSecond.wins.p2).toBeGreaterThan(hardSecond.wins.p1 * 3);
  });
});

describe("102 Table Tennis return planning", () => {
  const arriving = { x: 50, y: 128, vx: 0, vy: 90, spin: 0 };

  it("leaves the racket along the planned direction, faster for a push, spun by a sweep", () => {
    const n = hitNormal(20);
    expect(n.x).toBeCloseTo(Math.sin((20 * Math.PI) / 180));
    expect(n.y).toBeLessThan(0);
    const plain = afterHit(arriving, { angle: 0, push: 0, sweep: 0 }, 0);
    expect(plain.vy).toBeCloseTo(-90);
    expect(plain.spin).toBe(0);
    const pushed = afterHit(arriving, { angle: 0, push: 120, sweep: 25 }, 0);
    expect(Math.hypot(pushed.vx, pushed.vy)).toBeGreaterThan(120);
    expect(pushed.spin).toBeCloseTo(0.5);
  });

  it("lists one plain plan for the easy bot and a fan of plans for the others", () => {
    expect(candidatePlans(TENNIS_LEVELS[1])).toEqual([{ angle: 0, push: 0, sweep: 0 }]);
    expect(candidatePlans(TENNIS_LEVELS[2])).toHaveLength(7 * 3);
    expect(candidatePlans(TENNIS_LEVELS[3])).toHaveLength(7 * 3 * 2);
    expect(new Set(candidatePlans(TENNIS_LEVELS[3]).map((p) => p.push)).size).toBe(2);
  });

  it("scores a return that leaves by a side line far below one that stays in", () => {
    const view = viewWith({ rival: { x: 50, y: 25, vx: 0, vy: 0 } });
    const inPlay: Plan = { angle: 0, push: 0, sweep: 0 };
    const wide: Plan = { angle: 30, push: 0, sweep: 0 };
    const scoreIn = scorePlan(view, { ...arriving, x: 10 }, inPlay, TENNIS_LEVELS[2]);
    const scoreOut = scorePlan(
      view,
      { ...arriving, x: 90 },
      { ...wide, angle: 30 },
      TENNIS_LEVELS[2],
    );
    expect(scoreOut).toBeLessThan(scoreIn);
    expect(scoreOut).toBe(-1000);
  });

  it("prefers a return away from the rival's racket", () => {
    const rivalLeft = viewWith({ rival: { x: 10, y: 25, vx: 0, vy: 0 } });
    const rivalRight = viewWith({ rival: { x: 90, y: 25, vx: 0, vy: 0 } });
    const toRight: Plan = { angle: 15, push: 120, sweep: 0 };
    const toLeft: Plan = { angle: -15, push: 120, sweep: 0 };
    const ball = { ...arriving, x: 50 };
    expect(scorePlan(rivalLeft, ball, toRight, TENNIS_LEVELS[2])).toBeGreaterThan(
      scorePlan(rivalLeft, ball, toLeft, TENNIS_LEVELS[2]),
    );
    expect(scorePlan(rivalRight, ball, toLeft, TENNIS_LEVELS[2])).toBeGreaterThan(
      scorePlan(rivalRight, ball, toRight, TENNIS_LEVELS[2]),
    );
  });

  it("gives the hard bot a taste for shots that finish near a side line, but not outside it", () => {
    const view = viewWith({ rival: { x: 50, y: 25, vx: 0, vy: 0 } });
    const ball = { ...arriving, x: 50 };
    const wide: Plan = { angle: 12, push: 120, sweep: 0 };
    const soft = { ...TENNIS_LEVELS[3], cunning: false };
    expect(scorePlan(view, ball, wide, TENNIS_LEVELS[3])).toBeGreaterThan(
      scorePlan(view, ball, wide, soft),
    );
    const nearLine = scorePlan(
      view,
      { ...ball, x: 93 },
      { angle: 0, push: 0, sweep: 0 },
      TENNIS_LEVELS[3],
    );
    const centre = scorePlan(
      view,
      { ...ball, x: 60 },
      { angle: 0, push: 0, sweep: 0 },
      TENNIS_LEVELS[3],
    );
    expect(nearLine).toBeLessThan(centre + 100);
    expect(nearLine).toBeGreaterThan(-1000);
  });
});

describe("102 Table Tennis bot vs bot", () => {
  const pairings = [
    [1, 1],
    [2, 2],
    [3, 3],
    [1, 3],
    [2, 3],
  ] as const;
  it.each(pairings)(
    "plays 50 matches to the end with no exception, levels %i v %i",
    (p1, p2) => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 50,
        levels: { p1, p2 },
        seatOneBot: createTennisBot(),
      });
      assertBotReport(report, { minActionsPerSeat: 100 });
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(summariseReport(report)).toContain("50/50 finished");
    },
    SIM_TIMEOUT,
  );

  it("runs bot matches through the real runner, seat 2 being the core's own bot", () => {
    const runner = createMatchRunner({ core, seed: 5, mode: "bot", level: 3, makeRng });
    runner.begin();
    const seat1 = createTennisBot();
    const rng = makeRng(9);
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 60_000) {
      guard += 1;
      const view = runner.view("p1");
      if (view && runner.state().match.phase === "playing") {
        const action = seat1.pick(view, rng, 2);
        if (action) runner.submit("p1", action);
      }
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(input(freshState(), "p1", { type: "release" }).rackets.p1.held).toBe(false);
  });
});
