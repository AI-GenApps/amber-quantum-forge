import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { createIceBot, detour, PROFILES, shoveTarget, slideDistance } from "./bot";
import { fresh, makeRng, place, steer, wait, withFish } from "./helpers.testkit";
import { core, HOLE, type IceAction, type IceView } from "./index";
import { closestOnSegment } from "./vec";

const bird = { vx: 0, vy: 0, held: false, out: 0, immune: 0 };

const viewAt = (tick: number, patch: Partial<IceView> = {}): IceView => ({
  you: "p1",
  tick,
  own: { x: 50, y: 130, ...bird, stick: { x: 0, y: 0 } },
  rival: { x: 50, y: 30, ...bird },
  fish: [{ x: 20, y: 120 }],
  hole: { ...HOLE },
  count: { own: 0, rival: 0 },
  target: 30,
  winner: null,
  events: [],
  ...patch,
});

/** Calls the bot every step until it acts; returns the tick it first acted on. */
const firstAction = (view: (tick: number) => IceView, level: 1 | 2 | 3): number => {
  const bot = createIceBot();
  const rng = makeRng(2);
  for (let tick = 0; tick < 300; tick += 1) {
    if (bot.pick(view(tick), rng, level) !== null) return tick;
  }
  return -1;
};

describe("115 ice waddle: bot legality", () => {
  it.each(
    BOT_LEVELS,
  )("level %s only sends inputs the rules accept, as seat 1 and seat 2", (level) => {
    for (const seat of ["p1", "p2"] as const) {
      const bot = createIceBot();
      const rng = makeRng(level);
      let state = fresh(level);
      let sent = 0;
      for (let i = 0; i < 2400 && state.winner === null; i += 1) {
        const action = bot.pick(core.view(state, seat), rng, level);
        if (action !== null) {
          expect(core.isLegal(state, seat, action)).toBe(true);
          expect(action.seat).toBe(seat);
          state = core.apply(state, seat, action, { rng });
          sent += 1;
        }
        state = wait(state, 1, i);
      }
      expect(sent).toBeGreaterThan(5);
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
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.log().every((entry) => entry.bot && entry.seat === "p2")).toBe(true);
  });
});

describe("115 ice waddle: bot reaction", () => {
  it.each(BOT_LEVELS)("level %s waits its reaction delay before it goes for a fish", (level) => {
    const delay = PROFILES[level].delay;
    expect(delay).toBeGreaterThanOrEqual(8);
    expect(firstAction((tick) => viewAt(tick), level)).toBe(delay);
  });

  it("reacts slower at level 1 than level 3 and walks less hard", () => {
    expect(PROFILES[1].delay).toBeGreaterThan(PROFILES[2].delay);
    expect(PROFILES[2].delay).toBeGreaterThan(PROFILES[3].delay);
    expect(PROFILES[1].power).toBeLessThan(PROFILES[3].power);
  });

  it("answers a fish that is new only after the delay, not an old one at once", () => {
    const delay = PROFILES[2].delay;
    const bot = createIceBot();
    const rng = makeRng(2);
    for (let tick = 0; tick < 40; tick += 1) bot.pick(viewAt(tick, { fish: [] }), rng, 2);
    const first = (() => {
      for (let tick = 40; tick < 200; tick += 1) {
        if (bot.pick(viewAt(tick), rng, 2) !== null) return tick;
      }
      return -1;
    })();
    expect(first).toBe(40 + delay);
  });

  it("stands still after taking a fish for the level's pause", () => {
    const bot = createIceBot();
    const rng = makeRng(2);
    const walking = { ...viewAt(0).own, held: true, stick: { x: -1, y: 0 } };
    for (let tick = 0; tick < 40; tick += 1) bot.pick(viewAt(tick, { own: walking }), rng, 1);
    const taken = viewAt(40, { own: walking, count: { own: 1, rival: 0 } });
    expect(bot.pick(taken, rng, 1)).toEqual({ type: "release", seat: "p1" });
    const resting = viewAt(50, { own: { ...walking, held: false }, count: { own: 1, rival: 0 } });
    expect(bot.pick(resting, rng, 1)).toBeNull();
    const done = viewAt(40 + PROFILES[1].pauseAfterFish + 1, {
      own: { ...walking, held: false },
      count: { own: 1, rival: 0 },
    });
    expect(bot.pick(done, rng, 1)?.type).toBe("steer");
  });

  it("does nothing once decided, while out, or with no fish known", () => {
    const rng = makeRng(1);
    expect(createIceBot().pick(viewAt(50, { winner: "p1" }), rng, 3)).toBeNull();
    const out = viewAt(50, { own: { ...viewAt(0).own, out: 40 } });
    expect(createIceBot().pick(out, rng, 3)).toBeNull();
    expect(createIceBot().pick(viewAt(50, { fish: [] }), rng, 3)).toBeNull();
    const holding = viewAt(50, { fish: [], own: { ...viewAt(0).own, held: true } });
    expect(createIceBot().pick(holding, rng, 3)).toEqual({ type: "release", seat: "p1" });
  });

  it("starts a new memory after reset", () => {
    const bot = createIceBot();
    const rng = makeRng(1);
    for (let tick = 0; tick < 40; tick += 1) bot.pick(viewAt(tick), rng, 3);
    bot.reset?.();
    expect(bot.pick(viewAt(41), rng, 3)).toBeNull();
  });
});

describe("115 ice waddle: bot tactics", () => {
  const act = (view: IceView, level: 1 | 2 | 3, ticks = 40, seed = 1): IceAction | null => {
    const bot = createIceBot();
    const rng = makeRng(seed);
    let action: IceAction | null = null;
    for (let tick = view.tick - ticks; tick <= view.tick && action === null; tick += 1) {
      action = bot.pick({ ...view, tick }, rng, level);
    }
    return action;
  };

  /** The action on the final step, after the bot has had the view since `ticks` steps earlier. */
  const last = (view: IceView, level: 1 | 2 | 3, ticks = 40): IceAction | null => {
    const bot = createIceBot();
    const rng = makeRng(1);
    let action: IceAction | null = null;
    for (let tick = view.tick - ticks; tick <= view.tick; tick += 1) {
      action = bot.pick({ ...view, tick }, rng, level);
    }
    return action;
  };

  it("walks toward the fish: left fish gives a left stick, a far fish gives an up stick", () => {
    const left = act(viewAt(40, { fish: [{ x: 10, y: 130 }] }), 3) as { x: number; y: number };
    expect(left.x).toBeLessThan(-0.9);
    const far = act(viewAt(40, { fish: [{ x: 50, y: 60 }], hole: { x: 5, y: 5, r: 1 } }), 3) as {
      y: number;
    };
    expect(far.y).toBeGreaterThan(0.9);
  });

  it("walks at the profile's power", () => {
    const view = viewAt(40, { fish: [{ x: 10, y: 130 }] });
    const easy = act(view, 1) as { x: number };
    expect(Math.hypot(easy.x, 0)).toBeLessThanOrEqual(PROFILES[1].power + 1e-9);
  });

  it("picks the nearest fish at level 1 and avoids a rival's fish at level 3", () => {
    const fish = [
      { x: 35, y: 115 },
      { x: 80, y: 125 },
    ];
    const rival = { ...viewAt(0).rival, x: 30, y: 100 };
    const easy = act(viewAt(40, { fish, rival }), 1, 40, 5) as { x: number };
    expect(easy.x).toBeLessThan(0);
    const hard = act(viewAt(40, { fish, rival }), 3, 40, 5) as { x: number };
    expect(hard.x).toBeGreaterThan(0);
  });

  it("falls back to the least contested fish when the rival is nearer to all of them", () => {
    const fish = [
      { x: 30, y: 60 },
      { x: 75, y: 70 },
    ];
    const rival = { ...viewAt(0).rival, x: 50, y: 65 };
    expect(act(viewAt(40, { fish, rival }), 3)?.type).toBe("steer");
    expect(act(viewAt(40, { fish, rival }), 2)?.type).toBe("steer");
  });

  it("bends the walk around the hole when the fish lies behind it", () => {
    const view = viewAt(40, { fish: [{ x: 50, y: 30 }], own: { ...viewAt(0).own, y: 130 } });
    for (const level of [2, 3] as const) {
      const action = act(view, level) as { x: number; y: number };
      expect(Math.abs(action.x)).toBeGreaterThan(0.3);
    }
  });

  it("walks straight at the hole's side when carelessness picks it (level 1)", () => {
    let straight = 0;
    let bent = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const own = { ...viewAt(0).own, y: 100 };
      const action = act(viewAt(40, { own, fish: [{ x: 50, y: 30 }] }), 1, 40, seed) as {
        x: number;
      };
      if (Math.abs(action.x) < 0.2) straight += 1;
      else if (action.x > 0.45) bent += 1;
    }
    expect(straight).toBeGreaterThan(3);
    expect(straight).toBeLessThan(25);
    expect(bent).toBeGreaterThan(30);
  });

  it("steps away from the hole when it is too close (levels 2 and 3)", () => {
    const close = { ...viewAt(0).own, x: 50, y: 98 };
    for (const level of [2, 3] as const) {
      const action = act(viewAt(40, { own: close, fish: [{ x: 50, y: 30 }] }), level) as {
        y: number;
      };
      expect(action.y).toBeLessThan(-0.5);
    }
  });

  it("releases into a slide when the fish is within the slide and nothing is in the way", () => {
    const own = {
      ...viewAt(0).own,
      x: 80,
      y: 130,
      vx: -36,
      vy: 0,
      held: true,
      stick: { x: -1, y: 0 },
    };
    const view = viewAt(60, { own, fish: [{ x: 40, y: 130 }] });
    for (const level of [2, 3] as const) {
      expect(last(view, level, 60)).toEqual({ type: "release", seat: "p1" });
    }
    expect(last(view, 1, 60)?.type).not.toBe("release");
    expect(slideDistance(36)).toBeCloseTo(46.3, 1);
  });

  it("keeps walking when the fish is farther than a slide would carry it", () => {
    const own = {
      ...viewAt(0).own,
      x: 90,
      y: 130,
      vx: -36,
      vy: 0,
      held: true,
      stick: { x: -1, y: 0 },
    };
    const view = viewAt(60, { own, fish: [{ x: 10, y: 130 }] });
    expect(last(view, 3, 60)).toBeNull();
  });

  it("keeps sliding while the fish is on the path, and walks again when it is not", () => {
    const sliding = { ...viewAt(0).own, x: 80, y: 130, vx: -30, vy: 0, held: false };
    const bot = createIceBot();
    const rng = makeRng(1);
    let action: IceAction | null = null;
    for (let tick = 0; tick < 40; tick += 1) {
      action = bot.pick(viewAt(tick, { own: sliding, fish: [{ x: 50, y: 130 }] }), rng, 3);
    }
    expect(action).toBeNull();
    const off = createIceBot();
    for (let tick = 0; tick < 40; tick += 1) {
      action = off.pick(viewAt(tick, { own: sliding, fish: [{ x: 50, y: 100 }] }), rng, 3);
    }
    expect(action?.type).toBe("steer");
  });

  it("steers out of a slide that runs into the hole", () => {
    const sliding = { ...viewAt(0).own, x: 50, y: 110, vx: 0, vy: -30, held: false };
    const view = viewAt(40, { own: sliding, fish: [{ x: 50, y: 40 }] });
    const action = act(view, 3) as { type: string };
    expect(action?.type).toBe("steer");
  });

  it("level 3 charges a rival that lines up with the hole, when its own path is safe", () => {
    const view = viewAt(40, {
      own: { ...viewAt(0).own, x: 50, y: 135 },
      rival: { ...viewAt(0).rival, x: 50, y: 110 },
      fish: [],
    });
    expect(shoveTarget(view, 26)).toEqual({ x: 50, y: 110 });
    const action = act({ ...view, fish: [{ x: 10, y: 10 }] }, 3) as { x: number; y: number };
    expect(action.y).toBeGreaterThan(0.9);
    expect(shoveTarget({ ...view, rival: { ...view.rival, out: 20 } }, 26)).toBeNull();
    expect(shoveTarget({ ...view, rival: { ...view.rival, immune: 20 } }, 26)).toBeNull();
    expect(shoveTarget({ ...view, rival: { ...view.rival, x: 10, y: 20 } }, 26)).toBeNull();
    expect(shoveTarget({ ...view, own: { ...view.own, x: 20, y: 110 } }, 26)).toBeNull();
    expect(shoveTarget({ ...view, own: { ...view.own, y: 100 } }, 26)).toBeNull();
  });

  it("detour leaves a clear path alone and bends a blocked one around the hole", () => {
    const clear = { x: 10, y: 130 };
    expect(detour({ x: 50, y: 130 }, clear, HOLE, 20)).toBe(clear);
    const around = detour({ x: 50, y: 130 }, { x: 52, y: 30 }, HOLE, 20);
    expect(Math.hypot(around.x - HOLE.x, around.y - HOLE.y)).toBeCloseTo(24, 6);
    const dead = detour({ x: 50, y: 130 }, { x: 50, y: 30 }, HOLE, 20);
    expect(Math.hypot(dead.x - HOLE.x, dead.y - HOLE.y)).toBeCloseTo(24, 6);
    expect(closestOnSegment({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 5, y: 5 })).toEqual({
      x: 0,
      y: 0,
    });
  });
});

describe("115 ice waddle: bot determinism and play", () => {
  it("sends the same inputs for the same seed", () => {
    const run = (level: 1 | 2 | 3) => {
      const bot = createIceBot();
      const rng = makeRng(31);
      let state = steer(place(fresh(9), { x: 30 }), "p1", 1, 0);
      const log: unknown[] = [];
      for (let i = 0; i < 900 && state.winner === null; i += 1) {
        const action = bot.pick(core.view(state, "p2"), rng, level);
        if (action !== null) {
          log.push([i, action]);
          state = core.apply(state, "p2", action, { rng });
        }
        state = wait(state, 1, i);
      }
      return log;
    };
    for (const level of BOT_LEVELS) expect(run(level)).toEqual(run(level));
  });

  it("takes fish: a lone bot at any level collects some in 20 s", () => {
    for (const level of BOT_LEVELS) {
      const bot = createIceBot();
      const rng = makeRng(level);
      let state = withFish(fresh(level), fresh(level).fish);
      for (let i = 0; i < 1200 && state.winner === null; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, level);
        if (action !== null) state = core.apply(state, "p1", action, { rng });
        state = wait(state, 1, i);
      }
      expect(state.count.p1).toBeGreaterThanOrEqual(3);
    }
  });
});
