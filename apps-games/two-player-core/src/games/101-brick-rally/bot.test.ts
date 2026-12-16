import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { delayedView } from "./bot";
import { arrivalAt, OWN_LINE } from "./flight";
import {
  BRICK_LAYOUT,
  brickRallyCore as core,
  createRallyBot,
  PADDLE_MAX_X,
  PADDLE_MIN_X,
} from "./index";
import { chooseBall, contactOffset, incoming, RALLY_LEVELS, targetCentre } from "./plan";
import { makeRng } from "./testkit";
import type { BallView, RallyView } from "./types";

const live = (x: number, y: number, vx: number, vy: number): BallView => ({
  x,
  y,
  vx,
  vy,
  live: true,
});
const parked: BallView = { x: 50, y: 30, vx: 0, vy: 0, live: false };

const viewOf = (balls: readonly BallView[], tick = 0, ownX = 50, rivalX = 50): RallyView => ({
  you: "p1",
  tick,
  own: { x: ownX, held: true },
  rival: { x: rivalX },
  balls,
  bricks: BRICK_LAYOUT.map((brick) => ({ ...brick })),
  points: { own: 0, rival: 0 },
  target: 5,
  ended: false,
  events: [],
});

const calm = { float: () => 0, chance: () => false, next: () => 0 } as unknown as Rng;

describe("101 Brick Rally flight prediction", () => {
  it("predicts where a ball heading down arrives, including a wall bounce", () => {
    const straight = arrivalAt(live(30, 100, 0, 60), []);
    expect(straight?.x).toBeCloseTo(30);
    expect(Math.abs((straight?.ticks ?? 0) - (OWN_LINE - 100))).toBeLessThanOrEqual(1);
    const bounced = arrivalAt(live(10, 100, -30, 60), []);
    expect(bounced?.vx).toBeGreaterThan(0);
    expect(bounced?.x).toBeGreaterThan(0);
  });

  it("sees bricks in the way and breaks them in a private copy", () => {
    const view = viewOf([live(22, 40, 0, 70)]);
    const hit = arrivalAt(view.balls[0] as BallView, view.bricks);
    const clear = arrivalAt(view.balls[0] as BallView, []);
    expect(hit?.ticks).not.toBe(clear?.ticks);
    expect(view.bricks.every((brick) => brick.hits > 0)).toBe(true);
  });

  it("assumes a ball heading away comes straight back, and ignores a waiting ball", () => {
    const away = arrivalAt(live(40, 60, 0, -50), []);
    expect(away?.vy).toBeGreaterThan(0);
    expect(away?.x).toBeCloseTo(40);
    expect(arrivalAt(parked, [])).toBeNull();
    expect(arrivalAt(live(40, 100, 0, 0.0001), [], 30)).toBeNull();
  });
});

describe("101 Brick Rally bot plans", () => {
  it("lists live balls by arrival and tracks the nearest one at level 1", () => {
    const view = viewOf([live(20, 100, 0, 30), live(80, 130, 0, 60)]);
    const list = incoming(view);
    expect(list).toHaveLength(2);
    expect(list[0]?.ball.x).toBe(80);
    expect(chooseBall(view, list, 2)?.ball.x).toBe(80);
    expect(chooseBall(view, list, 1)?.ball.x).toBe(80);
    const far = viewOf([live(20, 140, 0, 20), live(80, 60, 0, 60)], 0, 20);
    expect(chooseBall(far, incoming(far), 1)?.ball.x).toBe(20);
    expect(chooseBall(viewOf([parked]), incoming(viewOf([parked])), 2)).toBeNull();
  });

  it("returns to the middle when no ball is in play", () => {
    expect(targetCentre(viewOf([parked, parked]), 3)).toBe(50);
  });

  it("asks for no offset at level 1, an offset away from the rival at level 2", () => {
    const view = viewOf([live(50, 100, 0, 60)], 0, 50, 20);
    const list = incoming(view);
    const chosen = list[0] as (typeof list)[number];
    expect(contactOffset(view, chosen, list, 1)).toBe(0);
    expect(contactOffset(view, chosen, list, 2)).toBe(0.5);
    const right = viewOf([live(50, 100, 0, 60)], 0, 50, 80);
    expect(contactOffset(right, chosen, list, 2)).toBe(-0.5);
    expect(targetCentre(view, 1)).toBeCloseTo(50);
    expect(targetCentre(view, 2)).toBeCloseTo(50 - 9 * 0.5);
  });

  it("aims at the brick cluster at level 3", () => {
    const left = viewOf([live(20, 100, 0, 60)]);
    const list = incoming(left);
    expect(contactOffset(left, list[0] as (typeof list)[number], list, 3)).toBeGreaterThan(0);
    const right = viewOf([live(80, 100, 0, 60)]);
    const rightList = incoming(right);
    expect(
      contactOffset(right, rightList[0] as (typeof rightList)[number], rightList, 3),
    ).toBeLessThan(0);
  });

  it("leans toward the second ball when two arrive close together but far apart", () => {
    const view = viewOf([live(20, 120, 0, 70), live(80, 100, 0, 80)]);
    const list = incoming(view);
    const first = list[0] as (typeof list)[number];
    expect(first.ball.x).toBe(20);
    const offset = contactOffset(view, first, list, 3);
    // The paddle centre lands to the right of the ball, toward the second one.
    expect(first.arrival.x - 9 * offset).toBeGreaterThan(first.arrival.x);
  });
});

describe("101 Brick Rally bot legality", () => {
  it.each(BOT_LEVELS)("level %i only submits moves a finger could make", (level) => {
    const bot = createRallyBot();
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    const rng = makeRng(level + 10);
    let moves = 0;
    for (let i = 0; i < 12000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game) {
        const view = runner.view("p1");
        if (view) {
          const action = bot.pick(view, rng, level);
          if (action !== null) {
            moves += 1;
            expect(core.isLegal(game, "p1", action)).toBe(true);
            expect(action.type).toBe("move");
            if (action.type === "move") {
              expect(action.x).toBeGreaterThanOrEqual(PADDLE_MIN_X);
              expect(action.x).toBeLessThanOrEqual(PADDLE_MAX_X);
            }
            runner.submit("p1", action);
          }
        }
      }
      runner.tick();
    }
    expect(moves).toBeGreaterThan(20);
    expect(runner.state().match.phase).toBe("match-end");
  });

  it("returns nothing between decisions and once the match is over, and skips an unchanged target", () => {
    const bot = createRallyBot();
    const view = viewOf([live(30, 100, 0, 60)], 0);
    expect(bot.pick(view, calm, 3)).toMatchObject({ type: "move" });
    expect(bot.pick({ ...view, tick: 1 }, calm, 3)).toBeNull();
    expect(bot.pick({ ...view, tick: 3 }, calm, 3)).toBeNull();
    expect(bot.pick({ ...view, tick: 6, ended: true }, calm, 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(view, calm, 3)).toMatchObject({ type: "move" });
  });

  it("acts on a late reading and picks the oldest one when none is old enough", () => {
    const early = viewOf([], 10);
    const later = viewOf([], 20);
    expect(delayedView([early, later], 26, 5)).toBe(later);
    expect(delayedView([early, later], 26, 8)).toBe(early);
    expect(delayedView([early, later], 26, 40)).toBe(early);
  });

  it("never reacts faster than eight steps and gets sharper with the level", () => {
    for (const level of BOT_LEVELS) expect(RALLY_LEVELS[level].delay).toBeGreaterThanOrEqual(8);
    expect(RALLY_LEVELS[1].delay).toBeGreaterThan(RALLY_LEVELS[2].delay);
    expect(RALLY_LEVELS[1].error).toBeGreaterThan(RALLY_LEVELS[3].error);
  });
});

describe("101 Brick Rally bot against bot", () => {
  const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number) =>
    assertBotReport(
      runBotMatches({
        core,
        makeRng,
        matches,
        seed,
        levels: { p1, p2 },
        seatOneBot: createRallyBot(),
      }),
      { minActionsPerSeat: 20 },
    );

  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(summariseReport(report)).toContain("101-brick-rally L2v2: 50/50 finished");
  });

  it.each(BOT_LEVELS)("plays 20 matches of level %i against level 1", (level) => {
    expect(run(level, 1, 20, 100 + level).finished).toBe(20);
  });

  it("lets stronger bots beat weaker ones nearly every match, from either seat", () => {
    expect(run(2, 1, 20, 200).wins.p1).toBeGreaterThanOrEqual(16);
    expect(run(1, 3, 20, 300).wins.p2).toBeGreaterThanOrEqual(16);
    expect(run(3, 2, 20, 400).wins.p1).toBeGreaterThan(10);
  });

  it("replays the same match from the same seed", () => {
    const first = run(2, 3, 5, 9);
    expect(run(2, 3, 5, 9).records).toEqual(first.records);
  });
});
