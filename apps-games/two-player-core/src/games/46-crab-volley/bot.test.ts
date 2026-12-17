import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { otherSeat, type Seat } from "../../match/seats";
import { createVolleyBot, HOME, VOLLEY_BOT_LEVELS } from "./bot";
import { act, fresh, makeRng, rally, wait, withCrab } from "./helpers.testkit";
import { core } from "./index";
import type { VolleyAction, VolleyState } from "./types";

const LEVELS = [1, 2, 3] as const;

/** Plays seat `seat` with a bot for `steps` steps; the other seat does nothing. Checks legality. */
const drive = (
  start: VolleyState,
  seat: Seat,
  level: BotLevel,
  steps: number,
  seed = 1,
): { state: VolleyState; sent: { tick: number; action: VolleyAction }[] } => {
  const bot = createVolleyBot();
  const rng = makeRng(seed);
  const sent: { tick: number; action: VolleyAction }[] = [];
  let state = withCrab(start, otherSeat(seat), {
    x: 92,
    y: otherSeat(seat) === "p2" ? 6 : 184,
    tx: 92,
    ty: otherSeat(seat) === "p2" ? 6 : 184,
  });
  for (let i = 0; i < steps && core.outcome(state) === null; i += 1) {
    const action = bot.pick(core.view(state, seat), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, seat, action)).toBe(true);
      sent.push({ tick: state.tick, action });
      state = act(state, seat, action);
    }
    state = wait(state, 1);
  }
  return { state, sent };
};

/** Both seats driven by bots of the given levels. */
const match = (l1: BotLevel, l2: BotLevel, seed: number, steps: number): VolleyState => {
  const bots = { p1: createVolleyBot(), p2: createVolleyBot() };
  const rngs = { p1: makeRng(seed), p2: makeRng(seed + 1) };
  const levels = { p1: l1, p2: l2 };
  let state = fresh(seed);
  for (let i = 0; i < steps && core.outcome(state) === null; i += 1) {
    for (const seat of ["p1", "p2"] as const) {
      const action = bots[seat].pick(core.view(state, seat), rngs[seat], levels[seat]);
      if (action !== null) {
        expect(core.isLegal(state, seat, action)).toBe(true);
        state = act(state, seat, action);
      }
    }
    state = wait(state, 1);
  }
  return state;
};

describe("46 crab volley: bot", () => {
  it("is on the core with three levels of reading delay, tracking noise and slips", () => {
    expect(core.bot).toBeDefined();
    const [easy, medium, hard] = LEVELS.map((level) => VOLLEY_BOT_LEVELS[level]);
    expect(easy?.delay).toBeGreaterThan(medium?.delay ?? 0);
    expect(medium?.delay).toBeGreaterThan(hard?.delay ?? 0);
    expect(easy?.noise).toBeGreaterThan(hard?.noise ?? 0);
    expect(easy?.slip).toBeGreaterThan(hard?.slip ?? 1);
    expect(easy?.runs).toBe(false);
  });

  it.each(LEVELS)("level %s sends only legal actions through a whole match", (level) => {
    const end = match(level, level, 3, 12_000);
    expect(end.tick).toBeGreaterThan(1000);
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(JSON.stringify(match(level, 2, 5, 3000))).toBe(
        JSON.stringify(match(level, 2, 5, 3000)),
      );
    }
  });

  it("does nothing once the match is over", () => {
    const bot = createVolleyBot();
    const over = core.view({ ...fresh(), winner: "p1" }, "p1");
    expect(bot.pick(over, makeRng(1), 3)).toBeNull();
  });

  it("walks to its home spot in the pause and only says so once", () => {
    const { sent } = drive(fresh(), "p2", 3, 30);
    expect(sent).toEqual([{ tick: 0, action: { type: "move", ...HOME } }]);
  });

  it("holds still while serving, then goes home again after the point", () => {
    const toss = wait(fresh(), 72);
    const { sent } = drive(toss, "p1", 3, 20);
    expect(sent.map((s) => s.action.type)).toEqual(["release"]);
    const rival = drive(wait(fresh(1, "p2"), 72), "p1", 3, 20);
    expect(rival.sent.map((s) => s.action.type)).toEqual(["move"]);
  });

  it("does not chase a ball that will land in the rival half, out or into the net", () => {
    const home = { type: "move", ...HOME };
    const own = rally({ x: 50, y: 60, z: 10, vy: -70, vz: 30, lastHitter: "p1", touches: 1 });
    const out = rally({ x: 50, y: 60, z: 20, vy: 250, vz: 0, lastHitter: "p2", touches: 1 });
    const low = rally({ x: 50, y: 100, z: 6, vy: -70, vz: 5, lastHitter: "p2", touches: 1 });
    const theirs = rally({ x: 50, y: 20, z: 30, vy: 20, vz: 0, lastHitter: "p2", touches: 1 });
    for (const state of [own, out, low, theirs]) {
      const { sent } = drive(state, "p1", 3, 15);
      expect(sent[0]?.action).toEqual(home);
    }
  });

  it("goes to the ball's contact point and returns it over the net", () => {
    for (const level of LEVELS) {
      const incoming = rally({
        x: 40,
        y: 70,
        z: 14,
        vx: 0,
        vy: 70,
        vz: 38,
        lastHitter: "p2",
        touches: 1,
      });
      const { state } = drive(incoming, "p1", level, 130);
      expect(state.ball.lastHitter).toBe("p1");
      expect(state.ball.vy).toBeLessThan(0);
    }
  });

  it("runs through a deep ball at hard for a longer return, and stands at easy", () => {
    const deep = rally({
      x: 50,
      y: 80,
      z: 14,
      vx: 0,
      vy: 70,
      vz: 38,
      lastHitter: "p2",
      touches: 1,
    });
    const start = withCrab(deep, "p1", { x: 50, y: 150, tx: 50, ty: 150 });
    const hard = drive(start, "p1", 3, 100);
    expect(hard.state.ball.lastHitter).toBe("p1");
    expect(hard.state.ball.vy).toBeCloseTo(-110, 0);
    const easy = drive(start, "p1", 1, 130);
    expect(easy.state.ball.lastHitter).toBe("p1");
    expect(easy.state.ball.vy).toBeCloseTo(-70, 0);
  });

  it("stops a crab that is moving while it waits to start its run", () => {
    const deep = rally({
      x: 50,
      y: 80,
      z: 14,
      vx: 0,
      vy: 70,
      vz: 38,
      lastHitter: "p2",
      touches: 1,
    });
    const start = withCrab(deep, "p1", { x: 20, y: 120, tx: 90, ty: 120 });
    const { sent } = drive(start, "p1", 3, 40);
    expect(sent.some((s) => s.action.type === "release")).toBe(true);
  });

  it("misreads a ball now and then at easy and almost never at hard", () => {
    const missed = (level: BotLevel): number => {
      let count = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        const incoming = rally({
          x: 50,
          y: 70,
          z: 14,
          vx: 0,
          vy: 70,
          vz: 38,
          lastHitter: "p2",
          touches: 1,
        });
        const { state } = drive(incoming, "p1", level, 160, seed);
        if (state.ball.lastHitter !== "p1") count += 1;
      }
      return count;
    };
    expect(missed(1)).toBeGreaterThan(missed(3));
  });

  it("starts fresh after reset", () => {
    const bot = createVolleyBot();
    const rng = makeRng(1);
    const view = core.view(fresh(), "p1");
    expect(bot.pick(view, rng, 2)).not.toBeNull();
    expect(bot.pick(view, rng, 2)).toBeNull();
    bot.reset?.();
    expect(bot.pick(view, rng, 2)).not.toBeNull();
  });
});
