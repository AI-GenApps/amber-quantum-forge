import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { createShieldBot, SHIELD_BOT_LEVELS, SHIELD_REACTION, threatOf } from "./bot";
import { act, ball, fresh, makeRng, quiet, wait, withBalls } from "./helpers.testkit";
import { core } from "./index";
import type { ShieldAction, ShieldState } from "./types";

const LEVELS = [1, 2, 3] as const;

/** Plays one seat with a bot (the other seat idle) for `steps`; every action must be legal. */
const drive = (
  start: ShieldState,
  level: BotLevel,
  steps: number,
  seed = 1,
  seat: "p1" | "p2" = "p1",
) => {
  const bot = createShieldBot();
  const rng = makeRng(seed);
  const sent: { tick: number; action: ShieldAction }[] = [];
  let state = start;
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

describe("41 shield fleet: bot", () => {
  it("is on the core with three levels that aim better and react faster", () => {
    expect(core.bot).toBeDefined();
    const [easy, medium, hard] = LEVELS.map((level) => SHIELD_BOT_LEVELS[level]);
    expect(easy?.error).toBe(8);
    expect(medium?.error).toBe(3);
    expect(hard?.error).toBe(1);
    expect(easy?.slip).toBeGreaterThan(medium?.slip ?? 1);
    expect(medium?.slip).toBeGreaterThan(hard?.slip ?? 1);
    expect(easy?.readsWarning).toBe(false);
    expect(hard?.readsWarning).toBe(true);
    expect(SHIELD_REACTION[1].meanTicks).toBeGreaterThan(SHIELD_REACTION[3].meanTicks);
  });

  it.each(LEVELS)("level %s sends only legal slides through a whole match", (level) => {
    const { state, sent } = drive(fresh(3), level, 6000);
    expect(sent.length).toBeGreaterThan(5);
    expect(state.blocks.p1).toBeGreaterThan(10);
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(drive(fresh(5), level, 1500, 2)).toEqual(drive(fresh(5), level, 1500, 2));
    }
  });

  it("does nothing once the match is over", () => {
    const over = core.view({ ...fresh(), winner: "p2" }, "p1");
    expect(createShieldBot().pick(over, makeRng(1), 3)).toBeNull();
  });

  it("reads a ball flying at its boat and aims at where it will cross the shield line", () => {
    const incoming = ball({ shooter: "p2", x: 20, y: 60, vx: 12, vy: 60, targetX: 40 });
    const state = withBalls(fresh(), [incoming]);
    const threat = threatOf(core.view(state, "p1"), false);
    expect(threat?.key).toBe("ball:99");
    expect(threat?.x).toBeCloseTo(20 + 12 * ((142 - 60) / 60), 9);
    // the top seat sees the same shot turned half a turn
    const shotAtTop = withBalls(fresh(), [
      ball({ shooter: "p1", x: 80, y: 100, vx: -12, vy: -60, targetX: 60 }),
    ]);
    expect(threatOf(core.view(shotAtTop, "p2"), false)?.x).toBeCloseTo(
      20 + 12 * ((142 - 60) / 60),
      9,
    );
  });

  it("picks the ball nearest its shield and ignores balls it fired or already past the line", () => {
    const view = core.view(
      withBalls(fresh(), [
        ball({ id: 1, shooter: "p2", x: 30, y: 40 }),
        ball({ id: 2, shooter: "p2", x: 70, y: 90 }),
        ball({ id: 3, shooter: "p1", x: 50, y: 120, vy: -60 }),
        ball({ id: 4, shooter: "p2", x: 50, y: 150 }),
      ]),
      "p1",
    );
    expect(threatOf(view, false)?.key).toBe("ball:2");
  });

  it("reads the rival cannon's warning at medium and hard but not at easy", () => {
    const state = fresh(6);
    const warned = wait(quiet(state), 0);
    const live = wait(
      { ...warned, boats: { ...state.boats, p2: { ...state.boats.p2, fireAt: 40 } } },
      20,
    );
    const view = core.view(live, "p1");
    expect(view.telegraphs.p2).not.toBeNull();
    expect(threatOf(view, false)).toBeNull();
    const seen = threatOf(view, true);
    expect(seen?.key.startsWith("warn:")).toBe(true);
    const aim = view.telegraphs.p2?.targetX ?? 0;
    // from the rival cannon (50, 4) to its target on the bottom hull, at the shield line
    expect(seen?.x).toBeCloseTo(50 + (aim - 50) * ((142 - 4) / (156 - 4)), 9);
  });

  it("puts the shield on the crossing after its reaction time, within its error", () => {
    for (const level of LEVELS) {
      const setting = SHIELD_BOT_LEVELS[level];
      const incoming = ball({ shooter: "p2", x: 20, y: 40, vx: 0, vy: 60, targetX: 20 });
      let near = 0;
      let first = Number.POSITIVE_INFINITY;
      for (let seed = 1; seed <= 30; seed += 1) {
        const { sent } = drive(withBalls(fresh(), [incoming]), level, 40, seed);
        const slide = sent.find((s) => s.tick > 0 || s.action.x !== 50);
        if (!slide) continue;
        first = Math.min(first, slide.tick);
        if (Math.abs(slide.action.x - 20) <= setting.error + 1e-9) near += 1;
      }
      expect(first).toBeGreaterThanOrEqual(8);
      expect(first).toBeLessThanOrEqual(
        SHIELD_REACTION[level].meanTicks + SHIELD_REACTION[level].spreadTicks + 1,
      );
      expect(near).toBeGreaterThan(15);
    }
  });

  it("misreads a shot now and then, most often at easy", () => {
    const missed = (level: BotLevel): number => {
      let count = 0;
      for (let seed = 1; seed <= 100; seed += 1) {
        const incoming = ball({ shooter: "p2", x: 50, y: 40, vx: 0, vy: 60, targetX: 50 });
        const { state } = drive(withBalls(fresh(), [incoming]), level, 150, seed);
        if (state.hits.p2 > 0) count += 1;
      }
      return count;
    };
    expect(missed(1)).toBeGreaterThan(missed(3));
    expect(missed(1)).toBeGreaterThan(5);
  });

  it("drifts back to the middle between shots, once", () => {
    const off = withBalls(act(fresh(), "p1", { type: "slide", x: 15 }), []);
    const { sent } = drive(off, 3, 40);
    expect(sent).toEqual([{ tick: 0, action: { type: "slide", x: 50 } }]);
    const centred = drive(quiet(fresh()), 3, 40);
    expect(centred.sent).toEqual([]);
  });

  it("at easy keeps to its first ball while the shield is still moving", () => {
    const far = withBalls(act(fresh(), "p1", { type: "slide", x: 15 }), [
      ball({ id: 1, shooter: "p2", x: 80, y: 40 }),
    ]);
    const moving = wait(far, 3);
    const view = core.view(moving, "p1");
    expect(Math.abs(view.shields.p1 - view.aims.p1)).toBeGreaterThan(1);
    expect(createShieldBot().pick(view, makeRng(1), 1)).toBeNull();
  });

  it("starts fresh after reset", () => {
    const bot = createShieldBot();
    const rng = makeRng(1);
    const state = withBalls(fresh(), [ball({ shooter: "p2", x: 20, y: 40 })]);
    const sendsAt = (tick: number) => bot.pick(core.view({ ...state, tick }, "p1"), rng, 3);
    expect(sendsAt(0)).toBeNull();
    expect(sendsAt(30)).not.toBeNull();
    expect(sendsAt(31)).toBeNull();
    bot.reset?.();
    expect(sendsAt(32)).toBeNull();
    expect(sendsAt(70)).not.toBeNull();
  });
});
