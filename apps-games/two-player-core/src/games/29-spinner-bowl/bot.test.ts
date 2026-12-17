import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { aimAt, createSpinnerBot, PROFILES } from "./bot";
import { fresh, makeRng, place, steer, wait } from "./helpers.testkit";
import { core, type SpinnerAction, type SpinnerView } from "./index";

const body = (x: number, y: number, vx = 0, vy = 0) => ({ x, y, vx, vy });

const viewAt = (tick: number, patch: Partial<SpinnerView> = {}): SpinnerView => ({
  you: "p2",
  tick,
  radius: 70,
  own: { ...body(0, -30), stick: { x: 0, y: 0 } },
  rival: body(0, 30),
  winner: null,
  events: [],
  ...patch,
});

describe("29 spinner bowl: bot legality", () => {
  it.each(
    BOT_LEVELS,
  )("level %s only sends sticks the rules accept, as seat 1 and seat 2", (level) => {
    for (const seat of ["p1", "p2"] as const) {
      const bot = createSpinnerBot();
      const rng = makeRng(level);
      let state = fresh(level);
      let sent = 0;
      for (let i = 0; i < 1500 && state.winner === null; i += 1) {
        const action = bot.pick(core.view(state, seat), rng, level);
        if (action !== null) {
          expect(core.isLegal(state, seat, action)).toBe(true);
          expect(action.seat).toBe(seat);
          state = core.apply(state, seat, action, { rng });
          sent += 1;
        }
        state = wait(state, 1);
      }
      expect(sent).toBeGreaterThan(0);
    }
  });

  it.each(
    BOT_LEVELS,
  )("level %s plays a bot match through the runner without a refused action", (level) => {
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      // seat 1 stays still: the bot only ever has to drive itself
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.log().every((entry) => entry.bot && entry.seat === "p2")).toBe(true);
  });
});

describe("29 spinner bowl: bot reaction", () => {
  it.each(BOT_LEVELS)("level %s waits its reaction delay before the first move", (level) => {
    const bot = createSpinnerBot();
    const rng = makeRng(2);
    const delay = PROFILES[level].delay;
    const firstMove = (() => {
      for (let tick = 0; tick < 200; tick += 1) {
        if (bot.pick(viewAt(tick), rng, level) !== null) return tick;
      }
      return -1;
    })();
    expect(firstMove).toBe(delay);
    expect(delay).toBeGreaterThanOrEqual(8);
  });

  it("reacts slower at level 1 than level 3", () => {
    expect(PROFILES[1].delay).toBeGreaterThan(PROFILES[2].delay);
    expect(PROFILES[2].delay).toBeGreaterThan(PROFILES[3].delay);
  });

  it("answers the rival's position of `delay` steps ago, not the current one", () => {
    const bot = createSpinnerBot();
    const rng = makeRng(1);
    const delay = PROFILES[2].delay;
    let action: SpinnerAction | null = null;
    for (let tick = 0; tick <= delay; tick += 1) {
      const rival = tick === 0 ? body(0, 30) : body(60, 0); // the rival jumps right after step 0
      action = bot.pick(viewAt(tick, { rival }), rng, 2);
    }
    // the stale sighting (straight ahead, at the top) still drives the stick, not the new one
    expect(action).not.toBeNull();
    expect((action as { x: number }).x).toBeLessThan(0.5);
  });

  it("stays quiet when the stick already points where it wants to go", () => {
    const bot = createSpinnerBot();
    const rng = makeRng(1);
    const noiseless = { ...viewAt(30), own: { ...body(0, -30), stick: { x: 0, y: 1 } } };
    let sent = 0;
    for (let tick = 0; tick < 30; tick += 1) {
      if (bot.pick({ ...noiseless, tick }, rng, 3) !== null) sent += 1;
    }
    expect(sent).toBeLessThanOrEqual(2);
  });

  it("does nothing once the round is decided", () => {
    expect(createSpinnerBot().pick(viewAt(500, { winner: "p1" }), makeRng(1), 3)).toBeNull();
  });

  it("restarts its memory after reset", () => {
    const bot = createSpinnerBot();
    const rng = makeRng(1);
    for (let tick = 0; tick < 40; tick += 1) bot.pick(viewAt(tick), rng, 3);
    bot.reset?.();
    expect(bot.pick(viewAt(41), rng, 3)).toBeNull();
  });
});

describe("29 spinner bowl: bot tactics", () => {
  it("easy lets go of the stick for half a second after a bump", () => {
    const bot = createSpinnerBot();
    const rng = makeRng(3);
    const holding = { x: 0, y: 1 };
    for (let tick = 0; tick < 40; tick += 1) {
      bot.pick(viewAt(tick, { own: { ...body(0, -30), stick: holding } }), rng, 1);
    }
    const hit = viewAt(40, { events: ["bump"], own: { ...body(0, -30), stick: holding } });
    expect(bot.pick(hit, rng, 1)).toEqual({ type: "release", seat: "p2" });
    const later = viewAt(55, { own: { ...body(0, -30), stick: { x: 0, y: 0 } } });
    expect(bot.pick(later, rng, 1)).toBeNull();
    const after = viewAt(71, { own: { ...body(0, -30), stick: { x: 0, y: 0 } } });
    expect(bot.pick(after, rng, 1)?.type).toBe("steer");
  });

  it("easy heads straight for the rival and ignores the rim; medium retreats from it", () => {
    const own = body(60, 0);
    const rival = body(0, 30);
    expect(aimAt(PROFILES[1], own, rival, 70)).toBe(rival);
    expect(aimAt(PROFILES[2], own, rival, 70)).toEqual({ x: 0, y: 0 });
    expect(aimAt(PROFILES[3], body(52, 0), rival, 70)).toEqual({ x: 0, y: 0 });
    expect(aimAt(PROFILES[3], body(52, 0), rival, 80)).not.toEqual({ x: 0, y: 0 });
  });

  it("medium and hard stage on the centre side of the rival, then charge when lined up", () => {
    const rival = body(40, 0);
    const own = body(-10, 0);
    const staged = aimAt(PROFILES[2], body(0, 30), rival, 70);
    expect(staged.x).toBeLessThan(rival.x);
    expect(staged.x).toBeGreaterThan(rival.x - 20);
    // lined up behind it (centre side, on the line through the centre): drive at the rival itself
    expect(aimAt(PROFILES[2], own, rival, 70)).toEqual(rival);
    const charge = aimAt(PROFILES[3], own, body(40, 0, 20, 0), 70);
    expect(charge.x).toBeCloseTo(40 + 20 * 0.15, 9);
  });

  it("copes with a rival standing on the bowl centre", () => {
    const aim = aimAt(PROFILES[3], body(0, -30), body(0, 0), 70);
    expect(Number.isFinite(aim.x) && Number.isFinite(aim.y)).toBe(true);
  });

  it("steers every level toward the rival when it is close and the rim is far", () => {
    for (const level of BOT_LEVELS) {
      const bot = createSpinnerBot();
      const rng = makeRng(8);
      let action: SpinnerAction | null = null;
      for (let tick = 0; tick < 60 && action === null; tick += 1) {
        action = bot.pick(viewAt(tick, { rival: body(0, 5) }), rng, level);
      }
      expect(action?.type).toBe("steer");
      expect((action as { y: number }).y).toBeGreaterThan(0);
    }
  });
});

describe("29 spinner bowl: bot determinism", () => {
  it("sends the same sticks for the same seed", () => {
    const run = (level: 1 | 2 | 3) => {
      const bot = createSpinnerBot();
      const rng = makeRng(31);
      let state = steer(place(fresh(), { x: -20 }), "p1", 1, 0);
      const log: unknown[] = [];
      for (let i = 0; i < 600 && state.winner === null; i += 1) {
        const action = bot.pick(core.view(state, "p2"), rng, level);
        if (action !== null) {
          log.push([i, action]);
          state = core.apply(state, "p2", action, { rng });
        }
        state = wait(state, 1);
      }
      return log;
    };
    for (const level of BOT_LEVELS) expect(run(level)).toEqual(run(level));
  });
});
