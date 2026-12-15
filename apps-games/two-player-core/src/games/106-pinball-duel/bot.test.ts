import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { delayedBall } from "./bot";
import { HOLD_LIMIT_TICKS } from "./constants";
import { pinballDuelCore as core, createPinballBot, PINBALL_LEVELS } from "./index";
import {
  type Approach,
  arrivalOf,
  candidatePlans,
  flipAction,
  PLAN_SCORING,
  rollout,
  sideOf,
  stateFromView,
  ZONE_Y,
} from "./plan";
import { flipOf, fresh, makeRng, playing, send, wait } from "./testkit";
import type { PinballAction, PinballView } from "./types";

/** Fifty matches are quick alone but slow on a loaded machine, so the limit is generous. */
const SIM_TIMEOUT = 600_000;

const viewOf = (patch: Parameters<typeof playing>[0]): PinballView =>
  core.view({ ...playing(patch), tick: 100 }, "p1");

describe("106 Pinball Duel bot legality", () => {
  it.each(BOT_LEVELS)("level %i only submits flips the rules accept", (level) => {
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    const bot = createPinballBot();
    runner.begin();
    const rng = makeRng(level + 10);
    let actions = 0;
    let downSince: Record<"left" | "right", number | null> = { left: null, right: null };
    for (let i = 0; i < 6000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game) {
        const view = runner.view("p1");
        const action = view ? bot.pick(view, rng, level) : null;
        if (action !== null && view) {
          actions += 1;
          expect(core.isLegal(game, "p1", action)).toBe(true);
          expect(action.seat).toBe("p1");
          expect(runner.submit("p1", action)).toBe(true);
          downSince = { ...downSince, [action.side]: action.down ? view.tick : null };
        }
        for (const side of ["left", "right"] as const) {
          const since = downSince[side];
          if (since !== null)
            expect((view?.tick ?? 0) - since).toBeLessThanOrEqual(HOLD_LIMIT_TICKS);
        }
      }
      runner.tick();
    }
    expect(actions).toBeGreaterThan(10);
  });

  it("sends the same actions for either seat, with its own seat named", () => {
    const bot = createPinballBot();
    const rng = makeRng(2);
    let state = { ...playing({ x: 30, y: 100, vx: 0, vy: 60 }), tick: 0 };
    let seen: PinballAction | null = null;
    for (let i = 0; i < 60 && seen === null; i += 1) {
      seen = bot.pick(core.view(state, "p1"), rng, 3);
      state = wait(state, 1);
    }
    expect(seen).toMatchObject({ type: "flip", seat: "p1", down: true });
    const other = createPinballBot();
    const turned = { ...playing({ x: 70, y: 90, vx: 0, vy: -60 }), tick: 0 };
    let again: PinballAction | null = null;
    let walk = turned;
    for (let i = 0; i < 60 && again === null; i += 1) {
      again = other.pick(core.view(walk, "p2"), makeRng(2), 3);
      walk = wait(walk, 1);
    }
    expect(again).toMatchObject({ type: "flip", seat: "p2", down: true });
  });
});

describe("106 Pinball Duel bot behaviour", () => {
  it("does nothing once the match is decided or while the ball waits", () => {
    const bot = createPinballBot();
    const rng = makeRng(1);
    expect(bot.pick({ ...viewOf({}), ended: true }, rng, 3)).toBeNull();
    expect(bot.pick(core.view(fresh(), "p1"), rng, 3)).toBeNull();
    expect(bot.pick(viewOf({ x: 50, y: 60, vx: 0, vy: -50 }), rng, 3)).toBeNull();
  });

  it("flips the flipper on the ball's side and lets go within the hold limit", () => {
    for (const level of BOT_LEVELS) {
      const bot = createPinballBot();
      const rng = makeRng(5);
      let state = { ...playing({ x: 28, y: 100, vx: 0, vy: 70 }), tick: 0 };
      let pressed: PinballAction | null = null;
      let released: PinballAction | null = null;
      let pressedAt = 0;
      for (let i = 0; i < 200 && released === null; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, level);
        if (action) {
          state = send(state, "p1", action);
          if (action.down && pressed === null) {
            pressed = action;
            pressedAt = i;
          } else if (!action.down && pressed !== null) released = action;
        }
        state = wait(state, 1);
        if (state.points.p1 + state.points.p2 > 0) break;
      }
      expect(pressed, `level ${level} pressed`).toMatchObject({ side: "left", down: true });
      expect(released).toMatchObject({ side: "left", down: false });
      expect(pressedAt).toBeGreaterThan(0);
    }
  });

  it("misses an approach when its lapse comes up", () => {
    const bot = createPinballBot();
    const lazy: Rng = { ...makeRng(1), chance: () => true };
    let state = { ...playing({ x: 28, y: 100, vx: 0, vy: 70 }), tick: 0 };
    for (let i = 0; i < 90; i += 1) {
      expect(bot.pick(core.view(state, "p1"), lazy, 1)).toBeNull();
      state = wait(state, 1);
    }
  });

  it("forgets a half-made plan on reset", () => {
    const bot = createPinballBot();
    const rng = makeRng(3);
    bot.pick(viewOf({ x: 28, y: 100, vx: 0, vy: 70 }), rng, 3);
    bot.reset?.();
    expect(bot.pick(viewOf({ x: 50, y: 60, vx: 0, vy: -50 }), rng, 3)).toBeNull();
  });

  it("reads the newest reading that is old enough", () => {
    const history = [10, 12, 14, 16].map((tick) => ({
      tick,
      ball: { x: tick, y: 0, vx: 0, vy: 0 },
    }));
    expect(delayedBall(history, 20, 6).tick).toBe(14);
    expect(delayedBall(history, 20, 4).tick).toBe(16);
    expect(delayedBall(history, 11, 8).tick).toBe(10);
  });

  it("never reacts faster than eight steps and gets quicker with the level", () => {
    for (const level of BOT_LEVELS) expect(PINBALL_LEVELS[level].delay).toBeGreaterThanOrEqual(8);
    expect(PINBALL_LEVELS[1].delay).toBeGreaterThan(PINBALL_LEVELS[2].delay);
    expect(PINBALL_LEVELS[2].delay).toBeGreaterThan(PINBALL_LEVELS[3].delay - 1);
    expect(PINBALL_LEVELS[1].error).toBeGreaterThan(PINBALL_LEVELS[3].error);
    expect(PLAN_SCORING[3].noise).toBeLessThan(PLAN_SCORING[2].noise);
  });
});

describe("106 Pinball Duel bot planning", () => {
  it("finds when a ball reaches the flipper row, and when it never does", () => {
    const coming = arrivalOf({ x: 28, y: 110, vx: 0, vy: 60 });
    expect(coming).not.toBeNull();
    expect(coming?.ball.y).toBeGreaterThanOrEqual(ZONE_Y);
    expect(coming?.ticks).toBeGreaterThan(10);
    // A ball leaving for the far end only comes back after the bounce there.
    expect(arrivalOf({ x: 28, y: 120, vx: 0, vy: -60 })?.ticks).toBeGreaterThan(100);
    expect(arrivalOf({ x: 40, y: ZONE_Y + 4, vx: 0, vy: 50 })?.ticks).toBe(0);
    expect(arrivalOf({ x: 50, y: 40, vx: 0, vy: 0 })).toBeNull();
  });

  it("picks the flipper on the ball's side", () => {
    expect(sideOf(10)).toBe("left");
    expect(sideOf(80)).toBe("right");
  });

  it("rebuilds the table from a view with the rival's fingers up", () => {
    const state = send(
      send(playing({ x: 30, y: 100, vx: 5, vy: 6 }), "p1", flipOf("p1", "right", true)),
      "p2",
      flipOf("p2", "left", true),
    );
    const rebuilt = stateFromView(core.view(wait(state, 3), "p1"));
    expect(rebuilt.flippers.p1.right.down).toBe(true);
    expect(rebuilt.flippers.p1.right.lift).toBeGreaterThan(0);
    expect(rebuilt.flippers.p2.left.down).toBe(false);
    expect(rebuilt.flippers.p2.left.lift).toBeGreaterThan(0);
    expect(rebuilt.pause).toBe(0);
    expect(rebuilt.winner).toBeNull();
  });

  it("offers more plans to the harder levels", () => {
    const approach: Approach = {
      view: viewOf({ x: 28, y: 110, vx: 0, vy: 60 }),
      ball: { x: 28, y: 110, vx: 0, vy: 60 },
      arrival: 30,
      side: "left",
    };
    const counts = BOT_LEVELS.map(
      (level) => candidatePlans(approach, PINBALL_LEVELS[level]).length,
    );
    expect(counts[0]).toBe(1);
    expect(counts[1]).toBeGreaterThan(1);
    expect(counts[2]).toBeGreaterThanOrEqual(counts[1] as number);
    for (const plan of candidatePlans({ ...approach, arrival: 2 }, PINBALL_LEVELS[3])) {
      expect(plan.flipIn).toBeGreaterThanOrEqual(0);
      expect(plan.hold).toBeLessThan(HOLD_LIMIT_TICKS);
    }
  });

  it("scores a save above a drain, and a drain through the middle as lost", () => {
    const level = PINBALL_LEVELS[3];
    const rng = makeRng(1);
    const ball = { x: 28, y: 110, vx: 0, vy: 60 };
    const approach: Approach = {
      view: viewOf(ball),
      ball,
      arrival: (arrivalOf(ball)?.ticks as number) ?? 0,
      side: "left",
    };
    const plans = candidatePlans(approach, level);
    const scores = plans.map((plan) => rollout(approach, plan, level, rng.fork("a")));
    expect(Math.max(...scores)).toBeGreaterThan(-1000);
    const late = rollout(approach, { side: "left", flipIn: 400, hold: 8 }, level, rng.fork("b"));
    expect(late).toBeLessThanOrEqual(Math.max(...scores));
    const middle = { x: 50, y: 110, vx: 0, vy: 60 };
    const doomed: Approach = { ...approach, view: viewOf(middle), ball: middle, side: "right" };
    for (const plan of candidatePlans(doomed, level)) {
      expect(rollout(doomed, plan, level, rng.fork("c"))).toBe(-1000);
    }
  });

  it("builds flip actions for seat 1's frame", () => {
    expect(flipAction("left", true)).toEqual({
      type: "flip",
      seat: "p1",
      side: "left",
      down: true,
    });
  });
});

describe("106 Pinball Duel bot matches", () => {
  const sim = (matches: number, level: 1 | 2 | 3, seed: number) => {
    const report = runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1: level, p2: level },
      seatOneBot: createPinballBot(),
    });
    assertBotReport(report, { minActionsPerSeat: 20 });
    return report;
  };

  it(
    "plays 50 bot-vs-bot matches without an exception, every one ending",
    () => {
      const reports = [sim(17, 1, 100), sim(17, 2, 200), sim(16, 3, 300)];
      const total = reports.reduce((sum, r) => sum + r.matches, 0);
      expect(total).toBe(50);
      for (const report of reports) {
        expect(report.finished).toBe(report.matches);
        expect(report.errors).toBe(0);
        expect(report.timeouts).toBe(0);
        console.log(summariseReport(report));
      }
    },
    SIM_TIMEOUT,
  );

  it(
    "plays the hard bot against the easy one and keeps every match legal",
    () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 6,
        seed: 40,
        levels: { p1: 3, p2: 1 },
        seatOneBot: createPinballBot(),
      });
      assertBotReport(report);
      expect(report.finished).toBe(6);
    },
    SIM_TIMEOUT,
  );

  it("replays the same match from the same seed", () => {
    const play = () =>
      runBotMatches({
        core,
        makeRng,
        matches: 1,
        seed: 9,
        levels: { p1: 2, p2: 2 },
        seatOneBot: createPinballBot(),
      }).records[0];
    expect(play()).toEqual(play());
  });
});
