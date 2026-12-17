import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { BOT_LEVELS } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { headings, steerFor } from "./bot";
import { act, carrying, fresh, loose, makeRng, wait, withPlayer } from "./helpers.testkit";
import { core, createHoopsBot, HOOP_TOP, HOOPS_BOT_LEVELS, MID_Y } from "./index";
import {
  BEST_RANGE,
  distance,
  FAR_HOOP,
  HOME,
  inHalf,
  landingSpot,
  spotOf,
  targetOf,
} from "./plan";
import type { HoopsState, HoopsView } from "./types";

const LEVELS: readonly BotLevel[] = BOT_LEVELS;

/** Bot of `seat` plays until it has shot; returns the state at the shot and the actions sent. */
const untilShot = (level: BotLevel, seat: Seat = "p1", seed = 1) => {
  const bot = createHoopsBot();
  const rng = makeRng(seed);
  let state = fresh(seed, seat);
  const sent: string[] = [];
  for (let i = 0; i < 1500; i += 1) {
    const action = bot.pick(core.view(state, seat), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, seat, action)).toBe(true);
      sent.push(action.type);
      if (action.type === "release" && state.ball.holder === seat) {
        return { state, sent, shotAt: state.tick };
      }
      state = act(state, seat, action);
    }
    state = wait(state, 1, i);
  }
  throw new Error("the bot never shot");
};

describe("112 hoops duel: bot", () => {
  it("is on the core, and reads the court later at the easier levels", () => {
    expect(core.bot).toBeDefined();
    expect(HOOPS_BOT_LEVELS[1].delay).toBeGreaterThan(HOOPS_BOT_LEVELS[2].delay);
    expect(HOOPS_BOT_LEVELS[2].delay).toBeGreaterThan(HOOPS_BOT_LEVELS[3].delay);
    expect(HOOPS_BOT_LEVELS[1].noise).toBeGreaterThan(HOOPS_BOT_LEVELS[3].noise);
    expect(HOOPS_BOT_LEVELS[1].delay).toBe(21);
    expect(HOOPS_BOT_LEVELS[3].delay).toBe(6);
    expect(headings()).toHaveLength(17);
    expect(steerFor({ x: 0.5, y: -1 })).toEqual({ type: "steer", x: 0.5, y: 1 });
  });

  it("shoots from the start spot at level 1, as soon as it has the ball and has seen it", () => {
    const { state, shotAt } = untilShot(1);
    expect(shotAt).toBeLessThanOrEqual(HOOPS_BOT_LEVELS[1].delay + 2);
    expect(distance(state.players.p1, HOOP_TOP)).toBeGreaterThan(100);
  });

  it("walks within 40 units at level 2, and shoots while moving slowly", () => {
    const { state } = untilShot(2);
    expect(distance(state.players.p1, HOOP_TOP)).toBeLessThanOrEqual(41.6);
    expect(distance(state.players.p1, HOOP_TOP)).toBeGreaterThan(30);
  });

  it("walks to the best spot at level 3, stops dead and then lifts", () => {
    for (const seat of ["p1", "p2"] as const) {
      const { state } = untilShot(3, seat);
      const me = state.players[seat];
      expect(Math.hypot(me.vx, me.vy)).toBeLessThan(2);
      const hoop = seat === "p1" ? HOOP_TOP : { x: 50, y: 176 };
      expect(distance(me, hoop)).toBeLessThanOrEqual(HOOPS_BOT_LEVELS[3].shootRange + 1.5);
    }
  });

  it.each(
    LEVELS,
  )("level %i shoots from the serve against a passive rival, and level 3 scores", (level) => {
    const bot = createHoopsBot();
    const rng = makeRng(level);
    let state = fresh(level);
    for (let i = 0; i < 3000 && state.baskets.p1 === 0 && state.winner === null; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, level);
      if (action !== null) {
        expect(core.isLegal(state, "p1", action)).toBe(true);
        state = act(state, "p1", action, i);
      }
      state = wait(state, 1, i);
    }
    expect(state.ball.shooter === "p1" || state.baskets.p1 > 0).toBe(true);
    // a miss falls in the rival's half, where a rival that never moves leaves it
    if (level === 3) expect(state.baskets.p1).toBeGreaterThan(0);
  });

  it("does nothing between baskets or after the end", () => {
    const bot = createHoopsBot();
    const rng = makeRng(2);
    const paused = { ...fresh(), phase: "pause" as const, pauseLeft: 30, tick: 500 };
    for (let i = 0; i < 30; i += 1) {
      expect(bot.pick({ ...core.view(paused, "p1"), tick: 500 + i }, rng, 3)).toBeNull();
    }
    expect(bot.pick({ ...core.view(fresh(), "p1"), over: true, tick: 600 }, rng, 3)).toBeNull();
  });

  it("starts again when time runs backwards (a new round)", () => {
    const bot = createHoopsBot();
    const rng = makeRng(3);
    const view = (tick: number) => ({ ...core.view(fresh(), "p1"), tick });
    for (let i = 0; i < 10; i += 1) bot.pick(view(100 + i), rng, 1);
    // the queue is full: a view from earlier has to flush it before the bot acts again
    expect(bot.pick(view(5), rng, 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(view(1), rng, 3)).toBeNull();
  });

  it("repeats nothing: a steady heading is sent once", () => {
    const bot = createHoopsBot();
    const rng = makeRng(4);
    let state = loose(fresh(), { x: 50, y: 175 });
    const sent: string[] = [];
    for (let i = 0; i < 90; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action !== null) {
        sent.push(JSON.stringify(action));
        state = act(state, "p1", action, i);
      }
      state = wait(state, 1, i);
    }
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.length).toBeLessThan(15);
  });
});

describe("112 hoops duel: bot planning", () => {
  const view = (state: HoopsState, seat: Seat = "p1"): HoopsView => core.view(state, seat);

  it("runs onto a loose ball in its own half, and goes home when it is in the rival's", () => {
    const mine = view(loose(fresh(), { x: 30, y: 150 }));
    expect(targetOf(mine, HOOPS_BOT_LEVELS[2])).toEqual({ x: 30, y: 150 });
    const theirs = view(loose(fresh(), { x: 30, y: 40 }));
    expect(targetOf(theirs, HOOPS_BOT_LEVELS[2])).toEqual(HOME);
    const rolling = view(loose(fresh(), { x: 30, y: 150, vx: 10, vy: 5 }));
    expect(targetOf(rolling, HOOPS_BOT_LEVELS[2]).x).toBeCloseTo(32, 6);
  });

  it("at level 3 runs to where a rival's shot will come down, in its own half", () => {
    const shot = {
      ...loose(fresh(), { x: 50, y: 60, vx: 0, vy: 40, z: 20, vz: 0 }),
    };
    const flying = view({ ...shot, ball: { ...shot.ball, inFlight: true, shooter: "p2" } });
    const land = landingSpot(flying);
    expect(land.y).toBeGreaterThan(60);
    const target = targetOf(flying, HOOPS_BOT_LEVELS[3]);
    expect(target.y).toBeGreaterThanOrEqual(MID_Y);
    expect(targetOf(flying, HOOPS_BOT_LEVELS[2])).toEqual(HOME);
    const mine = view({ ...shot, ball: { ...shot.ball, inFlight: true, shooter: "p1" } });
    expect(targetOf(mine, HOOPS_BOT_LEVELS[3])).toEqual(HOME);
    expect(inHalf({ x: -5, y: 10 })).toEqual({ x: 8, y: MID_Y + 1 });
  });

  it("picks a shooting spot the rival's body does not block", () => {
    const base = carrying(withPlayer(fresh(), "p1", { x: 50, y: 60 }), "p1");
    const open = view(withPlayer(base, "p2", { x: 10, y: 150 }));
    const straight = spotOf(open, HOOPS_BOT_LEVELS[3]);
    expect(distance(straight, FAR_HOOP)).toBeCloseTo(BEST_RANGE, 6);
    expect(straight.x).toBeCloseTo(50, 6);
    // the rival (seen from p1, p2 is at the top) stands on that spot
    const blocked = view(withPlayer(base, "p2", { x: 50, y: 14 + BEST_RANGE }));
    const other = spotOf(blocked, HOOPS_BOT_LEVELS[3]);
    expect(distance(other, FAR_HOOP)).toBeCloseTo(BEST_RANGE, 6);
    expect(distance(other, { x: 50, y: 14 + BEST_RANGE })).toBeGreaterThanOrEqual(18);
    expect(spotOf(open, HOOPS_BOT_LEVELS[1])).toEqual(open.me);
  });

  it("predicts the landing of a ball in the air from its speed", () => {
    const state = loose(fresh(), { x: 40, y: 100, vx: 10, vy: -20, z: 0, vz: 30 });
    const land = landingSpot(view(state));
    // 1 s of flight at g = 60
    expect(land.x).toBeCloseTo(50, 6);
    expect(land.y).toBeCloseTo(80, 6);
  });
});
