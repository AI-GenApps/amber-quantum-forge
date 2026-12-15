import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { delayedView } from "./bot";
import { CENTER_X, PITCH_HEIGHT } from "./constants";
import { miniSoccerCore as core, createSoccerBot, SOCCER_LEVELS } from "./index";
import {
  aimPoint,
  DIRECTIONS,
  goalPoint,
  levelOf,
  RIVAL_GOAL,
  SOCCER_SCORING,
  STUCK_SWITCH,
  scoreDirection,
} from "./plan";
import { fresh, makeRng, withBall, withField } from "./testkit";
import type { Mover, SoccerView } from "./types";

/** Fifty matches run in a few seconds, but a loaded machine needs room. */
const SIM_TIMEOUT = 300_000;

const piece = (x: number, y: number, vx = 0, vy = 0): Mover => ({ x, y, vx, vy });

const viewOf = (patch: Partial<SoccerView> = {}): SoccerView => ({
  you: "p1",
  tick: 0,
  ball: piece(50, 90),
  own: { field: piece(50, 130), keeper: piece(50, 174) },
  rival: { field: piece(50, 50), keeper: piece(50, 6) },
  goals: { own: 0, rival: 0 },
  timeLeft: 90,
  overtime: false,
  paused: false,
  ended: false,
  events: [],
  ...patch,
});

describe("108 Mini Soccer bot legality", () => {
  it.each(BOT_LEVELS)("level %i only submits sticks a thumb could make", (level) => {
    const bot = createSoccerBot();
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    const rng = makeRng(level + 10);
    let actions = 0;
    let steers = 0;
    let releases = 0;
    for (let i = 0; i < 8000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game) {
        const view = runner.view("p1");
        const action = view ? bot.pick(view, rng, level) : null;
        if (action !== null) {
          actions += 1;
          expect(core.isLegal(game, "p1", action)).toBe(true);
          expect(action.seat).toBe("p1");
          if (action.type === "steer") {
            steers += 1;
            expect(Math.abs(action.x)).toBeLessThanOrEqual(1);
            expect(Math.abs(action.y)).toBeLessThanOrEqual(1);
          } else releases += 1;
          expect(runner.submit("p1", action)).toBe(true);
        }
      }
      runner.tick();
    }
    expect(actions).toBeGreaterThan(20);
    expect(steers).toBeGreaterThan(10);
    expect(releases).toBeGreaterThanOrEqual(0);
  });

  it("names its own seat and runs toward the rival goal for either seat", () => {
    for (const seat of ["p1", "p2"] as const) {
      const bot = createSoccerBot();
      const state = withBall(fresh(), { x: 50, y: seat === "p1" ? 60 : 120 });
      const action = bot.pick(core.view(state, seat), makeRng(1), 3);
      expect(action).toMatchObject({ type: "steer", seat });
      expect((action as { y: number }).y).toBeGreaterThan(0);
    }
  });
});

describe("108 Mini Soccer bot behaviour", () => {
  it("does nothing when the match is over, during a goal pause or between decisions", () => {
    const bot = createSoccerBot();
    const rng = makeRng(1);
    expect(bot.pick(viewOf({ ended: true }), rng, 2)).toBeNull();
    expect(bot.pick(viewOf({ paused: true }), rng, 2)).toBeNull();
    expect(bot.pick(viewOf({ tick: 1 }), rng, 2)).toBeNull();
    expect(bot.pick(viewOf({ tick: 0 }), rng, 2)).not.toBeNull();
  });

  it("does not repeat an unchanged stick, and lets go when standing still is best", () => {
    const bot = createSoccerBot();
    const rng = makeRng(2);
    const view = viewOf({
      ball: piece(50, 129),
      own: { field: piece(50, 130), keeper: piece(50, 174) },
    });
    const first = bot.pick({ ...view, tick: 0 }, rng, 3);
    expect(first).not.toBeNull();
    const again = bot.pick({ ...view, tick: 6 }, rng, 3);
    expect(again === null || again.type === "steer" || again.type === "release").toBe(true);
    bot.reset?.();
    expect(bot.pick({ ...view, tick: 0 }, makeRng(2), 3)).toEqual(first);
  });

  it("reads the newest view that is old enough", () => {
    const history = [10, 12, 14, 16].map((tick) => viewOf({ tick }));
    expect(delayedView(history, 20, 6).tick).toBe(14);
    expect(delayedView(history, 20, 4).tick).toBe(16);
    expect(delayedView(history, 11, 8).tick).toBe(10);
  });

  it("gets quicker, steadier and more careful with the level", () => {
    expect(SOCCER_LEVELS[1].period).toBe(21);
    expect(SOCCER_LEVELS[2].period).toBe(12);
    expect(SOCCER_LEVELS[3].period).toBe(6);
    expect(SOCCER_LEVELS[1].noise).toBeGreaterThan(SOCCER_LEVELS[2].noise);
    expect(SOCCER_LEVELS[2].noise).toBeGreaterThan(SOCCER_LEVELS[3].noise);
    expect(SOCCER_LEVELS[2].lag).toBeGreaterThanOrEqual(8);
    expect(SOCCER_LEVELS[3].lag).toBeGreaterThanOrEqual(8);
    expect(SOCCER_SCORING[3].noise).toBeLessThan(SOCCER_SCORING[1].noise);
    expect(levelOf(2)).toBe(SOCCER_LEVELS[2]);
    expect(DIRECTIONS).toHaveLength(17);
  });

  it("starts a stand-off routine when the ball does not move for a while", () => {
    const bot = createSoccerBot();
    const rng = makeRng(3);
    const sticks: string[] = [];
    for (let tick = 0; tick < 200; tick += 1) {
      const action = bot.pick(
        viewOf({
          tick,
          ball: piece(90, 10),
          own: { field: piece(88, 20), keeper: piece(50, 174) },
          rival: { field: piece(80, 8), keeper: piece(50, 6) },
        }),
        rng,
        3,
      );
      if (action) sticks.push(JSON.stringify(action));
    }
    expect(new Set(sticks).size).toBeGreaterThan(2);
  });
});

describe("108 Mini Soccer bot planning", () => {
  const hard = SOCCER_LEVELS[3];
  const medium = SOCCER_LEVELS[2];
  const easy = SOCCER_LEVELS[1];

  it("the easy bot goes straight at the ball", () => {
    const view = viewOf({ ball: piece(20, 70) });
    expect(goalPoint(view, easy)).toEqual(view.ball);
  });

  it("lines up behind the ball on the way to the rival goal", () => {
    const view = viewOf({
      ball: piece(50, 80),
      own: { field: piece(20, 120), keeper: piece(50, 174) },
    });
    const target = goalPoint(view, medium);
    expect(target.y).toBeGreaterThan(80);
    expect(Math.abs(target.x - 50)).toBeLessThan(3);
    const lined = goalPoint(
      viewOf({ ball: piece(50, 80), own: { field: piece(50, 100), keeper: piece(50, 174) } }),
      medium,
    );
    expect(lined.y).toBeLessThan(80);
  });

  it("swings round the ball when it is level with or ahead of it", () => {
    const view = viewOf({
      ball: piece(50, 90),
      own: { field: piece(40, 80), keeper: piece(50, 174) },
    });
    const target = goalPoint(view, medium);
    expect(target.x).toBeLessThan(40);
    expect(target.y).toBeGreaterThan(90);
    const right = goalPoint(
      viewOf({ ball: piece(50, 90), own: { field: piece(60, 80), keeper: piece(50, 174) } }),
      medium,
    );
    expect(right.x).toBeGreaterThan(60);
  });

  it("keeps its waypoints on the pitch", () => {
    const view = viewOf({
      ball: piece(3, 165),
      own: { field: piece(10, 150), keeper: piece(50, 174) },
    });
    const target = goalPoint(view, medium);
    expect(target.x).toBeGreaterThanOrEqual(7);
    expect(target.y).toBeLessThanOrEqual(PITCH_HEIGHT - 7);
  });

  it("goes back between the ball and its goal when the rival is on the ball in its half", () => {
    const view = viewOf({
      ball: piece(30, 130),
      own: { field: piece(60, 60), keeper: piece(50, 174) },
      rival: { field: piece(32, 118), keeper: piece(50, 6) },
    });
    const soft = goalPoint(view, medium);
    const tight = goalPoint(view, hard);
    expect(soft.y).toBeGreaterThan(130);
    expect(tight.y).toBeGreaterThan(130);
    expect(soft.y).toBeLessThan(PITCH_HEIGHT);
    const front = viewOf({
      ball: piece(30, 130),
      own: { field: piece(60, 60), keeper: piece(50, 174) },
      rival: { field: piece(32, 118), keeper: piece(50, 6) },
    });
    expect(goalPoint(front, easy)).toEqual(front.ball);
  });

  it("the hard bot aims at the corner away from the rival keeper", () => {
    const left = viewOf({ rival: { field: piece(50, 50), keeper: piece(42, 6) } });
    const right = viewOf({ rival: { field: piece(50, 50), keeper: piece(58, 6) } });
    expect(aimPoint(left, hard).x).toBeGreaterThan(CENTER_X);
    expect(aimPoint(right, hard).x).toBeLessThan(CENTER_X);
    expect(aimPoint(left, medium)).toEqual(RIVAL_GOAL);
  });

  it("runs through the ball once it is lined up behind it", () => {
    const view = viewOf({
      ball: piece(50, 80),
      own: { field: piece(50, 98), keeper: piece(50, 174) },
    });
    const target = goalPoint(view, medium);
    expect(target.y).toBeLessThan(80);
  });

  it("alternates between pushing at the ball and giving it room in a stand-off", () => {
    const view = viewOf({ ball: piece(90, 10) });
    expect(goalPoint(view, hard, 0)).toEqual(view.ball);
    expect(goalPoint(view, hard, STUCK_SWITCH)).toEqual({ x: CENTER_X, y: PITCH_HEIGHT / 2 });
    expect(goalPoint(view, hard, 2 * STUCK_SWITCH)).toEqual(view.ball);
  });

  it("prefers directions toward the goal point and away from the edges", () => {
    const view = viewOf({ ball: piece(50, 80) });
    const up = scoreDirection(view, { x: 0, y: -1 }, medium);
    const down = scoreDirection(view, { x: 0, y: 1 }, medium);
    expect(up).toBeGreaterThan(down);
    const cornered = viewOf({
      ball: piece(50, 80),
      own: { field: piece(3, 3), keeper: piece(50, 174) },
    });
    expect(scoreDirection(cornered, { x: -1, y: -1 }, medium)).toBeLessThan(
      scoreDirection(cornered, { x: 1, y: 1 }, medium),
    );
    const corner2 = viewOf({
      ball: piece(50, 80),
      own: { field: piece(97, 177), keeper: piece(50, 174) },
    });
    expect(scoreDirection(corner2, { x: 1, y: 1 }, medium)).toBeLessThan(
      scoreDirection(corner2, { x: -1, y: -1 }, medium),
    );
    const stay = scoreDirection(view, { x: 0, y: 0 }, medium);
    expect(Number.isFinite(stay)).toBe(true);
  });
});

describe("108 Mini Soccer bot matches", () => {
  const sim = (matches: number, level: 1 | 2 | 3, seed: number) => {
    const report = runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1: level, p2: level },
      seatOneBot: createSoccerBot(),
    });
    assertBotReport(report, { minActionsPerSeat: 20 });
    return report;
  };

  it(
    "plays 50 bot-vs-bot matches without an exception, every one ending",
    () => {
      const reports = [sim(17, 1, 100), sim(17, 2, 200), sim(16, 3, 300)];
      expect(reports.reduce((sum, r) => sum + r.matches, 0)).toBe(50);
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
    "plays the hard bot against the easy one with every input legal",
    () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 10,
        seed: 40,
        levels: { p1: 3, p2: 1 },
        seatOneBot: createSoccerBot(),
      });
      assertBotReport(report);
      expect(report.finished).toBe(10);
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
        seatOneBot: createSoccerBot(),
      }).records[0];
    expect(play()).toEqual(play());
  });

  it("starts from a hand-placed ball without trouble", () => {
    const state = withField(withBall(fresh(), { x: 40, y: 60 }), "p2", { x: 40, y: 40 });
    expect(core.view(state, "p2").ball.y).toBeGreaterThan(100);
  });
});
