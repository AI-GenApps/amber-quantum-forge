import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { delayedView } from "./bot";
import { tankDuelCore as core, createTankBot, ROCKS } from "./index";
import { DIRECTIONS, planAim, scoreMove, TANK_LEVELS } from "./plan";
import { makeRng } from "./testkit";
import type { ShellView, TankSeatView, TankView } from "./types";

const tank = (x: number, y: number, extra: Partial<TankView> = {}): TankView => ({
  x,
  y,
  vx: 0,
  vy: 0,
  hp: 3,
  hull: -Math.PI / 2,
  turret: -Math.PI / 2,
  reload: 0,
  immune: 0,
  ...extra,
});

const viewOf = (
  own: TankView,
  rival: TankView,
  tick = 0,
  shells: readonly ShellView[] = [],
  oneStick = false,
): TankSeatView => ({
  you: "p1",
  tick,
  oneStick,
  own,
  rival,
  shells,
  ended: false,
  events: [],
});

const calm = { float: () => 0, chance: () => false, next: () => 0 } as unknown as Rng;
const dirOf = (x: number, y: number) => ({ x, y });

describe("40 Tank Duel bot legality", () => {
  it.each(BOT_LEVELS)("level %i only submits sticks a thumb could make (two sticks)", (level) => {
    const bot = createTankBot();
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    const rng = makeRng(level + 10);
    let lastRound = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 20000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.round !== lastRound) {
        lastRound = match.round;
        bot.reset?.();
      }
      if (match.phase === "playing" && game) {
        const view = runner.view("p1");
        if (view) {
          const action = bot.pick(view, rng, level);
          if (action !== null) {
            seen.add(action.type);
            expect(core.isLegal(game, "p1", action)).toBe(true);
            if (action.type !== "release") {
              expect(Math.hypot(action.x, action.y)).toBeLessThanOrEqual(1 + 1e-9);
            }
            runner.submit("p1", action);
          }
        }
      }
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(seen.has("move")).toBe(true);
    expect(seen.has("aim")).toBe(true);
  });

  it.each(BOT_LEVELS)("level %i sends only move inputs in the one-stick fallback", (level) => {
    const bot = createTankBot();
    const runner = createMatchRunner({
      core,
      seed: level,
      mode: "bot",
      level,
      makeRng,
      gameOptions: { oneStick: true },
    });
    runner.begin();
    const rng = makeRng(level + 20);
    let moves = 0;
    for (let i = 0; i < 4000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game) {
        const view = runner.view("p1");
        const action = view ? bot.pick(view, rng, level) : null;
        if (action !== null) {
          moves += 1;
          expect(action.type === "aim").toBe(false);
          expect(core.isLegal(game, "p1", action)).toBe(true);
          runner.submit("p1", action);
        }
      }
      runner.tick();
    }
    expect(moves).toBeGreaterThan(10);
  });

  it("returns nothing once its tank is destroyed or the round is over, and between decisions", () => {
    const bot = createTankBot();
    const alive = viewOf(tank(50, 140), tank(50, 20), 0);
    expect(bot.pick(alive, calm, 2)).not.toBeNull();
    expect(bot.pick({ ...alive, tick: 2 }, calm, 2)).toBeNull();
    expect(bot.pick({ ...alive, ended: true }, calm, 2)).toBeNull();
    expect(bot.pick(viewOf(tank(50, 140, { hp: 0 }), tank(50, 20), 4), calm, 2)).toBeNull();
    // The aim step of a one-stick bot is skipped.
    expect(bot.pick(viewOf(tank(50, 140), tank(50, 20), 1, [], true), calm, 2)).toBeNull();
  });

  it("alternates move and aim decisions and does not repeat an unchanged one", () => {
    const bot = createTankBot();
    const view = (tick: number) => viewOf(tank(50, 140), tank(50, 20), tick);
    expect(bot.pick(view(0), calm, 3)?.type).toMatch(/move|release/);
    expect(bot.pick(view(1), calm, 3)?.type).toBe("aim");
    expect(bot.pick(view(3), calm, 3)).toBeNull();
    expect(bot.pick(view(4), calm, 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(view(3), calm, 3)?.type).toMatch(/move|release/);
  });

  it("acts on a late reading and picks the oldest one when none is old enough", () => {
    const early = viewOf(tank(1, 1), tank(2, 2), 10);
    const later = viewOf(tank(3, 3), tank(4, 4), 20);
    expect(delayedView([early, later], 26, 5)).toBe(later);
    expect(delayedView([early, later], 26, 8)).toBe(early);
    expect(delayedView([early, later], 26, 40)).toBe(early);
  });

  it("never reacts faster than eight steps and gets sharper with the level", () => {
    for (const level of BOT_LEVELS) expect(TANK_LEVELS[level].delay).toBeGreaterThanOrEqual(8);
    expect(TANK_LEVELS[1].delay).toBeGreaterThan(TANK_LEVELS[2].delay);
    expect(TANK_LEVELS[1].aimError).toBeGreaterThan(TANK_LEVELS[2].aimError);
    expect(TANK_LEVELS[2].aimError).toBeGreaterThan(TANK_LEVELS[3].aimError);
  });
});

describe("40 Tank Duel bot plans", () => {
  const view = viewOf(tank(50, 100), tank(50, 40));
  const score = (dir: { x: number; y: number }, v = view, level: 1 | 2 | 3 = 2) =>
    scoreMove(v, dir, TANK_LEVELS[level]);

  it("lists sixteen directions and standing still", () => {
    expect(DIRECTIONS).toHaveLength(17);
    expect(DIRECTIONS[0]).toEqual({ x: 0, y: 0 });
  });

  it("avoids walls and rocks", () => {
    const atWall = viewOf(tank(8, 80), tank(50, 20));
    expect(score(dirOf(-1, 0), atWall)).toBeLessThan(score(dirOf(1, 0), atWall));
    const atTop = viewOf(tank(50, 8), tank(50, 100));
    expect(score(dirOf(0, -1), atTop)).toBeLessThan(score(dirOf(0, 1), atTop));
    const atRight = viewOf(tank(92, 80), tank(50, 20));
    expect(score(dirOf(1, 0), atRight)).toBeLessThan(score(dirOf(-1, 0), atRight));
    const atBottom = viewOf(tank(50, 152), tank(50, 20));
    expect(score(dirOf(0, 1), atBottom)).toBeLessThan(score(dirOf(0, -1), atBottom));
    const rock = ROCKS[0] as (typeof ROCKS)[number];
    const nearRock = viewOf(tank(rock.x, rock.y + 20), tank(50, 20));
    expect(score(dirOf(0, -1), nearRock)).toBeLessThan(score(dirOf(0, 1), nearRock));
  });

  it("keeps a good range to the rival", () => {
    const close = viewOf(tank(50, 60), tank(50, 40));
    expect(score(dirOf(0, 1), close, 2)).toBeGreaterThan(score(dirOf(0, -1), close, 2));
  });

  it("steps out of the way of a shell on a collision course at level 2 but only a near one at level 1", () => {
    const shells: ShellView[] = [{ x: 50, y: 60, vx: 0, vy: 100, mine: false, left: 100 }];
    const shot = viewOf(tank(50, 100), tank(50, 20), 0, shells);
    expect(score(dirOf(1, 0), shot, 2)).toBeGreaterThan(score(dirOf(0, 0), shot, 2));
    // Far away the easy bot ignores the same shell.
    const calmScore = viewOf(tank(50, 100), tank(50, 20));
    expect(score(dirOf(0, 0), shot, 1) - score(dirOf(0, 0), calmScore, 1)).toBeCloseTo(0);
    const near: ShellView[] = [{ x: 50, y: 92, vx: 0, vy: 100, mine: false, left: 100 }];
    const close = viewOf(tank(50, 100), tank(50, 20), 0, near);
    expect(score(dirOf(1, 0), close, 1)).toBeGreaterThan(score(dirOf(0, 0), close, 1));
    const own: ShellView[] = [{ x: 50, y: 92, vx: 0, vy: 100, mine: true, left: 100 }];
    expect(score(dirOf(0, 0), viewOf(tank(50, 100), tank(50, 20), 0, own), 2)).toBe(
      score(dirOf(0, 0), calmScore, 2),
    );
  });

  it("likes cover behind a rock: while reloading at level 2, always at level 3, never at level 1", () => {
    const rock = ROCKS[0] as (typeof ROCKS)[number];
    const rival = tank(rock.x, 80);
    const covered = viewOf(tank(rock.x, 150, { reload: 20 }), rival);
    const open = viewOf(tank(rock.x + 40, 150, { reload: 20 }), rival);
    const dir = dirOf(0, 0);
    expect(score(dir, covered, 2) - score(dir, open, 2)).toBeGreaterThan(0);
    const ready = viewOf(tank(rock.x, 150, { reload: 0 }), rival);
    const readyOpen = viewOf(tank(rock.x + 40, 150, { reload: 0 }), rival);
    const coverGain = (level: 1 | 2 | 3) => score(dir, ready, level) - score(dir, readyOpen, level);
    expect(coverGain(3)).toBeGreaterThan(coverGain(2));
    expect(coverGain(1)).toBeLessThanOrEqual(coverGain(2));
  });

  it("aims at the rival, leads a moving one (levels 2 and 3), and holds fire without a clear line", () => {
    const still = planAim(viewOf(tank(50, 100), tank(50, 40)), TANK_LEVELS[2], 0, true);
    expect(still.angle).toBeCloseTo(-Math.PI / 2);
    expect(still.deflection).toBe(1);
    const moving = viewOf(tank(50, 100), tank(50, 40, { vx: 30 }));
    expect(planAim(moving, TANK_LEVELS[2], 0, true).angle).toBeGreaterThan(-Math.PI / 2);
    expect(planAim(moving, TANK_LEVELS[1], 0, true).angle).toBeCloseTo(-Math.PI / 2);
    expect(planAim(moving, TANK_LEVELS[3], 0.1, true).angle).toBeGreaterThan(
      planAim(moving, TANK_LEVELS[3], 0, true).angle,
    );
    const rock = ROCKS[0] as (typeof ROCKS)[number];
    const blocked = viewOf(tank(rock.x, 150), tank(rock.x, 60));
    expect(planAim(blocked, TANK_LEVELS[2], 0, true).deflection).toBe(0.3);
    expect(planAim(blocked, TANK_LEVELS[1], 0, true).deflection).toBe(1);
    expect(planAim(viewOf(tank(50, 100), tank(50, 40)), TANK_LEVELS[2], 0, false).deflection).toBe(
      0.3,
    );
  });

  it("holds fire half of the time at level 1", () => {
    const bot = createTankBot();
    const at = (tick: number) => bot.pick(viewOf(tank(50, 140), tank(50, 20), tick), calm, 1);
    expect(at(0)).not.toBeNull();
    const aim = at(1);
    expect(aim?.type === "aim" ? Math.hypot(aim.x, aim.y) : 0).toBeCloseTo(1);
    const quiet = at(49 - (49 % 6) + 1);
    expect(quiet?.type === "aim" ? Math.hypot(quiet.x, quiet.y) : 0).toBeCloseTo(0.3);
  });
});

describe("40 Tank Duel bot against bot", () => {
  const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number, oneStick = false) =>
    assertBotReport(
      runBotMatches({
        core,
        makeRng,
        matches,
        seed,
        levels: { p1, p2 },
        seatOneBot: createTankBot(),
        ...(oneStick ? { gameOptions: { oneStick: true } } : {}),
      }),
      { minActionsPerSeat: 20 },
    );

  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(summariseReport(report)).toContain("40-tank-duel L2v2: 50/50 finished");
  });

  it.each(BOT_LEVELS)("plays 50 matches of level %i against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("plays 50 matches in the one-stick fallback", () => {
    expect(run(3, 2, 50, 7, true).finished).toBe(50);
  });

  it("lets stronger bots beat the easy bot most of the time, from either seat", () => {
    expect(run(3, 1, 30, 200).wins.p1).toBeGreaterThan(17);
    expect(run(1, 3, 30, 300).wins.p2).toBeGreaterThan(17);
    expect(run(2, 1, 30, 400).wins.p1).toBeGreaterThan(17);
  });

  it("replays the same match from the same seed", () => {
    const first = run(2, 3, 5, 9);
    expect(run(2, 3, 5, 9).records).toEqual(first.records);
  });
});
