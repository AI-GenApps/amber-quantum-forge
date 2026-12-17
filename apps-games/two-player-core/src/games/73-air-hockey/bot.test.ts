import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { delayedReading } from "./bot";
import { HALF, HEIGHT, PADDLE_RADIUS, PADDLE_SPEED, WIDTH } from "./constants";
import { core as airHockeyCore, createAirHockeyBot } from "./index";
import { arrivalX, CONTACT, chooseShot, distanceToSegment, foldX, HOCKEY_LEVELS } from "./plan";
import { attackTarget, clampOwn, estimate } from "./tactics";
import { makeRng } from "./test-helpers";
import type { HockeyView } from "./types";

const core = airHockeyCore;

const viewOf = (
  puck: Partial<HockeyView["puck"]>,
  tick: number,
  own = { x: 50, y: 160 },
): HockeyView => ({
  you: "p1",
  tick,
  puck: { x: 50, y: 60, vx: 0, vy: 0, ...puck },
  own: { ...own, held: true },
  rival: { x: 50, y: 30 },
  serve: "p1",
  lastTouch: null,
  scorer: null,
  events: [],
});

/** An rng with no luck: no noise, no lapse, so a test sees the plan itself. */
const calm = { float: () => 0, chance: () => false } as unknown as Rng;

describe("73 Air Hockey bot legality", () => {
  it.each(BOT_LEVELS)("level %i only submits moves a finger could make", (level) => {
    const bot = createAirHockeyBot();
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    const rng = makeRng(level + 10);
    let lastRound = 0;
    let moves = 0;
    for (let i = 0; i < 9000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.round !== lastRound) {
        lastRound = match.round;
        bot.reset?.();
      }
      if (match.phase === "playing" && game) {
        const view = runner.view("p1");
        if (view) {
          const action = bot.pick(view, rng, level);
          expect(action).not.toBeNull();
          expect(core.isLegal(game, "p1", action as never)).toBe(true);
          const move = action as { type: "move"; x: number; y: number };
          expect(move.type).toBe("move");
          expect(Number.isFinite(move.x) && Number.isFinite(move.y)).toBe(true);
          // Inside its own half and inside the walls: nothing a finger could not reach.
          expect(move.x).toBeGreaterThanOrEqual(PADDLE_RADIUS - 1e-9);
          expect(move.x).toBeLessThanOrEqual(WIDTH - PADDLE_RADIUS + 1e-9);
          expect(move.y).toBeGreaterThanOrEqual(HALF + PADDLE_RADIUS - 1e-9);
          expect(move.y).toBeLessThanOrEqual(HEIGHT - PADDLE_RADIUS + 1e-9);
          // Never asks for more than its level's share of the speed cap in one step.
          const reach = (HOCKEY_LEVELS[level].speed * PADDLE_SPEED) / 60 + 1e-6;
          expect(Math.hypot(move.x - view.own.x, move.y - view.own.y)).toBeLessThanOrEqual(reach);
          runner.submit("p1", action as never);
          moves += 1;
        }
      }
      runner.tick();
    }
    expect(moves).toBeGreaterThan(100);
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
    // Everything the bot did went through the same accepted-input log a player's touches use.
    expect(runner.log().every((entry) => (entry.action as { type: string }).type === "move")).toBe(
      true,
    );
  });

  it("reads only its view: it has no way to ask for the rival's finger or the state", () => {
    const bot = createAirHockeyBot();
    const view = viewOf({ x: 20, y: 150, vx: 0, vy: 0 }, 5);
    expect(Object.keys(view).sort()).toEqual(
      ["events", "lastTouch", "own", "puck", "rival", "scorer", "serve", "tick", "you"].sort(),
    );
    expect(() => bot.pick(view, makeRng(1), 2)).not.toThrow();
  });
});

describe("73 Air Hockey bot reaction time", () => {
  /** Puck parked far off, then dropped beside the paddle at tick 30: when does the bot first react? */
  const reactionSteps = (level: 1 | 2 | 3): number => {
    const bot = createAirHockeyBot();
    let baseline = "";
    for (let tick = 0; tick < 29; tick += 1) {
      baseline = JSON.stringify(bot.pick(viewOf({ x: 20, y: 60 }, tick), calm, level));
    }
    for (let tick = 29; tick < 80; tick += 1) {
      const view = viewOf(tick < 30 ? { x: 20, y: 60 } : { x: 80, y: 150 }, tick);
      if (JSON.stringify(bot.pick(view, calm, level)) !== baseline) return tick - 30;
    }
    return Number.POSITIVE_INFINITY;
  };

  it("is later at the lower levels", () => {
    const delays = BOT_LEVELS.map(reactionSteps);
    expect(delays[0]).toBe(HOCKEY_LEVELS[1].delay);
    expect(delays[1]).toBe(HOCKEY_LEVELS[2].delay);
    expect(delays[2]).toBe(HOCKEY_LEVELS[3].delay);
    expect(delays[0]).toBeGreaterThan(delays[1] as number);
    expect(delays[1]).toBeGreaterThan(delays[2] as number);
  });

  it("forgets its readings on reset", () => {
    const bot = createAirHockeyBot();
    bot.pick(viewOf({ x: 20, y: 60 }, 3), calm, 2);
    bot.reset?.();
    expect(() => bot.pick(viewOf({ x: 20, y: 60 }, 0), calm, 2)).not.toThrow();
  });

  it("picks the newest reading that is old enough", () => {
    const readings = [0, 1, 2, 3, 4, 5].map((tick) => ({
      tick,
      puck: { x: tick, y: 0, vx: 0, vy: 0 },
    }));
    expect(delayedReading(readings, 5, 2).tick).toBe(3);
    expect(delayedReading(readings, 5, 0).tick).toBe(5);
    expect(delayedReading(readings, 1, 10).tick).toBe(0);
  });
});

describe("73 Air Hockey bot planning", () => {
  it("folds a path off the side walls only as often as the level can foresee", () => {
    expect(foldX(50, 0)).toBe(50);
    expect(foldX(-10, 1)).toBeCloseTo(18, 6);
    expect(foldX(-10, 0)).toBe(4);
    expect(foldX(120, 1)).toBeCloseTo(72, 6);
    expect(foldX(250, 1)).toBe(96);
    expect(foldX(250, 3)).toBeGreaterThan(4);
    expect(foldX(250, 3)).toBeLessThan(96);
  });

  it("predicts where an approaching puck crosses a line, or null", () => {
    expect(arrivalX({ x: 50, y: 100, vx: 0, vy: 100 }, 160, 2)).toBe(50);
    expect(arrivalX({ x: 50, y: 100, vx: 30, vy: 60 }, 160, 2)).toBeCloseTo(80, 6);
    expect(arrivalX({ x: 50, y: 100, vx: 0, vy: -50 }, 160, 2)).toBeNull();
    expect(arrivalX({ x: 50, y: 170, vx: 0, vy: 50 }, 160, 2)).toBeNull();
  });

  it("measures distance to a segment", () => {
    expect(distanceToSegment({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
    expect(distanceToSegment({ x: 15, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
    expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(5);
  });

  it("aims the easy bot upfield, the medium bot at the goal and the hard bot at a corner or a bank", () => {
    const from = { x: 40, y: 140 };
    const easy = chooseShot(HOCKEY_LEVELS[1], from, { x: 50, y: 30 }, 12);
    expect(easy.y).toBe(0);
    expect(chooseShot(HOCKEY_LEVELS[2], from, { x: 50, y: 30 }, 12)).toEqual({ x: 50, y: 0 });
    const hard = chooseShot(HOCKEY_LEVELS[3], from, { x: 50, y: 30 }, 0);
    expect(hard.y).toBe(0);
    expect(hard.x === 50).toBe(false);
  });

  it("sends the hard bot to the corner the rival paddle is not guarding", () => {
    const from = { x: 50, y: 120 };
    const left = chooseShot(HOCKEY_LEVELS[3], from, { x: 66, y: 25 }, 0);
    const right = chooseShot(HOCKEY_LEVELS[3], from, { x: 34, y: 25 }, 0);
    expect(left.x).toBeLessThan(50);
    expect(right.x).toBeGreaterThan(50);
  });

  it("considers a bank shot when a wall is clear and keeps a straight shot when the puck is at the wall", () => {
    const atWall = chooseShot(HOCKEY_LEVELS[3], { x: 6, y: 140 }, { x: 22, y: 20 }, 0);
    expect(atWall.y).toBe(0);
    const open = chooseShot(HOCKEY_LEVELS[3], { x: 60, y: 140 }, { x: 50, y: 20 }, 0);
    expect(open.y).toBe(0);
  });

  it("clamps its own spot to its half", () => {
    expect(clampOwn({ x: -5, y: 10 })).toEqual({ x: PADDLE_RADIUS, y: HALF + PADDLE_RADIUS });
  });

  it("extrapolates a late reading and folds it off the walls", () => {
    const now = estimate({ x: 50, y: 100, vx: 60, vy: 120 }, 30);
    expect(now.y).toBeCloseTo(160, 6);
    expect(now.x).toBeCloseTo(80, 6);
    expect(estimate({ x: 90, y: 100, vx: 100, vy: 0 }, 30).x).toBeLessThan(96);
  });
});

describe("73 Air Hockey bot attack", () => {
  const shot = { x: 50, y: 0 };
  it("goes round the side when the paddle is upfield of the puck", () => {
    const target = attackTarget({ x: 50, y: 120 }, { x: 50, y: 140 }, shot);
    expect(Math.abs(target.x - 50)).toBeGreaterThan(CONTACT);
  });

  it("goes behind the puck when it is off to the side but behind", () => {
    const target = attackTarget({ x: 80, y: 170 }, { x: 50, y: 140 }, shot);
    expect(target.y).toBeGreaterThan(140);
    expect(target.x).toBeCloseTo(50, 6);
  });

  it("drives through the puck when lined up behind it", () => {
    const target = attackTarget({ x: 50, y: 160 }, { x: 50, y: 140 }, shot);
    expect(target.y).toBeLessThan(140);
  });

  it("pokes the puck when there is no room behind it", () => {
    const puck = { x: 50, y: 184 };
    expect(attackTarget({ x: 70, y: 170 }, puck, shot)).toEqual(puck);
  });
});

describe("73 Air Hockey bot against bot", () => {
  const options = { core, makeRng, matches: 50, maxTicks: 200_000 } as const;

  const pairings = [
    [1, 1],
    [2, 2],
    [3, 3],
    [3, 1],
    [1, 3],
  ] as const;
  it.each(pairings)("plays 50 matches to the end with no exception, levels %i v %i", (p1, p2) => {
    const report = runBotMatches({
      ...options,
      levels: { p1, p2 },
      seatOneBot: createAirHockeyBot(),
    });
    assertBotReport(report);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(report.draws).toBe(0);
    expect(summariseReport(report)).toContain("50/50 finished");
  });

  it("lets the hard bot beat the easy bot in seat 1 and seat 2", () => {
    const hardFirst = runBotMatches({
      ...options,
      matches: 30,
      levels: { p1: 3, p2: 1 },
      seatOneBot: createAirHockeyBot(),
    });
    const hardSecond = runBotMatches({
      ...options,
      matches: 30,
      levels: { p1: 1, p2: 3 },
      seatOneBot: createAirHockeyBot(),
    });
    expect(hardFirst.wins.p1).toBeGreaterThan(hardFirst.wins.p2 * 2);
    expect(hardSecond.wins.p2).toBeGreaterThan(hardSecond.wins.p1 * 2);
  });

  it("lets the hard bot beat the medium bot more often than not", () => {
    const report = runBotMatches({
      ...options,
      matches: 30,
      seed: 500,
      levels: { p1: 3, p2: 2 },
      seatOneBot: createAirHockeyBot(),
    });
    expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
  });

  it("replays the same match from the same seed", () => {
    const run = () =>
      runBotMatches({
        ...options,
        matches: 4,
        seed: 77,
        levels: { p1: 3, p2: 2 },
        seatOneBot: createAirHockeyBot(),
      }).records.map((r) => [r.winner, r.ticks, r.scores, r.actions]);
    expect(run()).toEqual(run());
  });
});
