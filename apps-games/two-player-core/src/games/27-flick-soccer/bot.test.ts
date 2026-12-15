import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { BOT_LEVELS } from "../../bot/types";
import type { Seat } from "../../match/seats";
import {
  aimPoints,
  type Candidate,
  candidatesFor,
  choose,
  POWERS,
  throwOf,
  velocityOf,
  worthOf,
} from "./bot";
import { act, fresh, makeRng, parked, piece, step, until, withLayout } from "./helpers.testkit";
import { core, createFlickBot, FLICK_BOT_LEVELS, MAX_PULL, MIN_PULL, simulate } from "./index";
import type { FlickState, FlickView } from "./types";

const LEVELS: readonly BotLevel[] = BOT_LEVELS;

/** The bot of `seat` plays its turn; returns the actions it sent (each checked legal). */
const playTurn = (state: FlickState, seat: Seat, level: BotLevel, seed = 1) => {
  const bot = createFlickBot();
  const rng = makeRng(seed);
  const sent: { tick: number; type: string }[] = [];
  let now = state;
  for (let i = 0; i < 400 && now.phase === "aim"; i += 1) {
    const action = bot.pick(core.view(now, seat), rng, level);
    if (action !== null) {
      expect(core.isLegal(now, seat, action)).toBe(true);
      sent.push({ tick: now.phaseTicks, type: action.type });
      now = act(now, seat, action);
    }
    now = step(now);
  }
  return { state: now, sent };
};

describe("27 flick soccer: bot", () => {
  it("is on the core with a level table that gets stronger", () => {
    expect(core.bot).toBeDefined();
    expect(FLICK_BOT_LEVELS[1].candidates).toBe(12);
    expect(FLICK_BOT_LEVELS[2].candidates).toBe(40);
    expect(FLICK_BOT_LEVELS[3].candidates).toBe(80);
    expect(FLICK_BOT_LEVELS[1].angleDeg).toBeGreaterThan(FLICK_BOT_LEVELS[2].angleDeg);
    expect(FLICK_BOT_LEVELS[2].angleDeg).toBeGreaterThan(FLICK_BOT_LEVELS[3].angleDeg);
    expect(FLICK_BOT_LEVELS[1].think).toBeGreaterThan(FLICK_BOT_LEVELS[3].think);
    expect(FLICK_BOT_LEVELS[1].loose).toBe(0.25);
  });

  it.each(LEVELS)("level %i waits, then aims and releases with legal actions", (level) => {
    const { state, sent } = playTurn(fresh(3), "p1", level);
    expect(sent.map((s) => s.type)).toEqual(["aim", "release"]);
    expect(sent[0]?.tick).toBe(FLICK_BOT_LEVELS[level].think);
    expect(state.phase).toBe("slide");
    expect(state.flicks.p1).toBe(1);
  });

  it.each(LEVELS)("level %i plays from seat 2's side of the table as well", (level) => {
    const { state, sent } = playTurn(fresh(5, "p2"), "p2", level);
    expect(sent.map((s) => s.type)).toEqual(["aim", "release"]);
    expect(state.flicks.p2).toBe(1);
  });

  it("does nothing when it is not its turn, or after the match is decided", () => {
    const bot = createFlickBot();
    const rng = makeRng(1);
    const state = fresh();
    expect(bot.pick(core.view(state, "p2"), rng, 2)).toBeNull();
    const over = { ...state, phase: "over" as const, winner: "p1" as const };
    expect(bot.pick(core.view(over, "p1"), rng, 3)).toBeNull();
    expect(bot.pick(core.view({ ...state, phase: "slide" }, "p1"), rng, 3)).toBeNull();
  });

  it("starts a fresh plan for each turn and when time runs backwards", () => {
    const bot = createFlickBot();
    const rng = makeRng(2);
    let state = fresh(4);
    const view = (s: FlickState): FlickView => core.view({ ...s, phaseTicks: 200 }, "p1");
    expect(bot.pick(view(state), rng, 1)?.type).toBe("aim");
    expect(bot.pick(view(state), rng, 1)?.type).toBe("release");
    // the same turn has been thrown: a new flick count means a new plan
    state = { ...state, flicks: { p1: 1, p2: 1 }, tick: 900 };
    expect(bot.pick(view(state), rng, 1)?.type).toBe("aim");
    // a new round: the clock restarts
    state = { ...fresh(4), tick: 3 };
    expect(bot.pick(view(state), rng, 1)?.type).toBe("aim");
    bot.reset?.();
    expect(bot.pick(view(state), rng, 1)?.type).toBe("aim");
  });

  it("only ever throws pulls between the cancel limit and full power", () => {
    const rng = makeRng(9);
    for (const level of LEVELS) {
      for (let i = 0; i < 40; i += 1) {
        const candidate: Candidate = { disc: i % 5, angle: i * 0.7, power: POWERS[i % 4] ?? 1 };
        const action = throwOf(candidate, FLICK_BOT_LEVELS[level], rng);
        const length = Math.hypot(action.dx, action.dy);
        expect(length).toBeGreaterThan(MIN_PULL);
        expect(length).toBeLessThanOrEqual(MAX_PULL + 1e-9);
        expect(core.isLegal(fresh(), "p1", action)).toBe(true);
      }
    }
  });

  it("makes more careful throws at the harder levels", () => {
    const spread = (level: BotLevel) => {
      const rng = makeRng(3);
      const candidate: Candidate = { disc: 0, angle: -Math.PI / 2, power: 0.5 };
      let worst = 0;
      for (let i = 0; i < 200; i += 1) {
        const a = throwOf(candidate, FLICK_BOT_LEVELS[level], rng);
        worst = Math.max(worst, Math.abs(Math.atan2(-a.dy, -a.dx) - candidate.angle));
      }
      return worst;
    };
    expect(spread(1)).toBeGreaterThan(spread(2));
    expect(spread(2)).toBeGreaterThan(spread(3));
  });

  it("builds the candidate count of its level, from the discs and the ball", () => {
    const view = core.view(fresh(), "p1");
    const rng = makeRng(4);
    for (const level of LEVELS) {
      const list = candidatesFor(view, FLICK_BOT_LEVELS[level], rng);
      expect(list).toHaveLength(FLICK_BOT_LEVELS[level].candidates);
      for (const c of list) {
        expect(c.disc).toBeGreaterThanOrEqual(0);
        expect(c.disc).toBeLessThan(5);
        expect(c.power).toBeGreaterThan(0);
      }
    }
    expect(aimPoints(view.ball, false)).toHaveLength(2);
    expect(aimPoints(view.ball, true)).toHaveLength(4);
    const v = velocityOf({ disc: 0, angle: 0, power: 0.5 });
    expect(v.vx).toBeCloseTo(120, 6);
    expect(v.vy).toBeCloseTo(0, 6);
  });

  it("tops the list up with random flicks when there are more slots than ideas", () => {
    const view = core.view(fresh(), "p1");
    const rng = makeRng(4);
    const settings = { ...FLICK_BOT_LEVELS[2], candidates: 200 };
    expect(candidatesFor(view, settings, rng)).toHaveLength(200);
  });

  it("values goals above everything and prefers the ball far up the pitch", () => {
    const settings = FLICK_BOT_LEVELS[3];
    const mid = { low: [], high: [piece(80, 30)], ball: piece(50, 90) };
    const far = { ...mid, ball: piece(50, 30) };
    const own = { ...mid, ball: piece(50, 165) };
    expect(worthOf("high", mid, settings)).toBeGreaterThan(worthOf(null, far, settings));
    expect(worthOf("low", mid, settings)).toBeLessThan(worthOf(null, own, settings));
    expect(worthOf(null, far, settings)).toBeGreaterThan(worthOf(null, mid, settings));
    expect(worthOf(null, mid, settings)).toBeGreaterThan(worthOf(null, own, settings));
    const crowded = { ...mid, high: [piece(52, 92)] };
    expect(worthOf(null, crowded, settings)).toBeLessThan(worthOf(null, mid, settings));
    expect(worthOf(null, crowded, FLICK_BOT_LEVELS[1])).toBe(
      worthOf(null, mid, FLICK_BOT_LEVELS[1]),
    );
  });

  it("finds the goal when the ball sits in front of the rival goal", () => {
    const state = withLayout(parked(fresh()), {
      low: [piece(50, 60), piece(35, 175), piece(65, 175), piece(80, 170), piece(92, 150)],
      ball: piece(50, 40),
    });
    const view = core.view(state, "p1");
    const best = choose(view, { ...FLICK_BOT_LEVELS[3], candidates: 40 }, makeRng(6));
    const result = simulate(
      {
        low: view.me.map((p, i) => (i === best.disc ? { ...p, ...velocityOf(best) } : p)),
        high: view.rival,
        ball: view.ball,
      },
      240,
      makeRng(1),
    );
    expect(result.goal).toBe("high");
  });

  it("scores goals against a passive rival when it plays on", () => {
    let state = fresh(11);
    const bot = createFlickBot();
    const rng = makeRng(11);
    for (let i = 0; i < 6000 && state.phase !== "over"; i += 1) {
      if (state.turn === "p1") {
        const action = bot.pick(core.view(state, "p1"), rng, 3);
        if (action !== null) state = act(state, "p1", action);
      }
      state = step(state);
    }
    expect(state.goals.p1).toBeGreaterThan(0);
  });

  it("reads only the view: its choice does not depend on the core state beyond it", () => {
    const a = createFlickBot().pick(
      { ...core.view(fresh(2), "p1"), phaseTicks: 100 },
      makeRng(1),
      2,
    );
    const b = createFlickBot().pick(
      { ...core.view(fresh(99), "p1"), phaseTicks: 100 },
      makeRng(1),
      2,
    );
    expect(a).toEqual(b);
    expect(until(fresh(), "aim").phase).toBe("aim");
  });
});
