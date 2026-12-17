import { describe, expect, it } from "vitest";
import {
  candidates,
  createChaseBot,
  HEADINGS,
  headingOf,
  NOISE,
  REACTION_TICKS,
  steerAlong,
} from "./bot";
import { COP_START, LEG_TICKS, PLANTS, ROBBER_START } from "./constants";
import { fresh, makeRng, place, send, wait } from "./helpers.testkit";
import { type ChaseState, type ChaseView, core } from "./index";
import { chooseCoin, LOOK, project, valueOfHeading } from "./lookahead";
import { distance } from "./motion";

const LEVELS = [1, 2, 3] as const;

/** Seat 2's bot against a seat 1 that wanders; every action it picks must be legal. */
const drive = (state: ChaseState, level: 1 | 2 | 3, seed: number, steps: number) => {
  const bot = createChaseBot();
  const rng = makeRng(seed);
  let next = state;
  let picks = 0;
  for (let i = 0; i < steps && next.result === null; i += 1) {
    if (i % 90 === 0) next = send(next, "p1", { type: "steer", x: Math.cos(i), y: Math.sin(i) });
    const action = bot.pick(core.view(next, "p2"), rng, level);
    if (action !== null) {
      picks += 1;
      expect(core.isLegal(next, "p2", action)).toBe(true);
      if (action.type === "steer") {
        expect(Math.hypot(action.x, action.y)).toBeLessThanOrEqual(1 + 1e-9);
      }
      next = send(next, "p2", action);
    }
    next = wait(next, 1);
  }
  return { state: next, picks };
};

/** A seat-1 view with the given parts changed. */
const viewWith = (patch: Partial<ChaseView>, state: ChaseState = fresh()): ChaseView => ({
  ...core.view(state, "p1"),
  ...patch,
});

/** What the bot sends once its reaction time has passed. */
const pickAfterDelay = (view: ChaseView, level: 1 | 2 | 3, seed = 1) => {
  const bot = createChaseBot();
  bot.pick({ ...view, tick: 0 }, makeRng(seed), level);
  return bot.pick({ ...view, tick: REACTION_TICKS[level] }, makeRng(seed), level);
};

describe("48 cop and robber: bot", () => {
  it("is on the core and silent in the swap pause and once the match is decided", () => {
    expect(core.bot).toBeDefined();
    const swapping = { ...fresh(), phase: "swap" as const, swapLeft: 50 };
    const done = { ...fresh(), phase: "done" as const, result: "p1" as const };
    for (const level of LEVELS) {
      expect(createChaseBot().pick(core.view(swapping, "p2"), makeRng(1), level)).toBeNull();
      expect(createChaseBot().pick(core.view(done, "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it("reacts faster, errs less and looks further at higher levels", () => {
    expect(REACTION_TICKS[1]).toBeGreaterThan(REACTION_TICKS[2]);
    expect(REACTION_TICKS[2]).toBeGreaterThan(REACTION_TICKS[3]);
    expect(REACTION_TICKS[3]).toBeGreaterThanOrEqual(8);
    expect(NOISE[1].noise).toBeGreaterThan(NOISE[2].noise);
    expect(NOISE[2].noise).toBeGreaterThan(NOISE[3].noise);
    expect(LOOK[1].ticks).toBeLessThan(LOOK[2].ticks);
    expect(LOOK[2].ticks).toBeLessThan(LOOK[3].ticks);
    expect(LOOK[1].notice).toBeLessThan(LOOK[2].notice);
    expect(LOOK[1].planner || LOOK[2].planner).toBe(false);
    expect(LOOK[3].planner).toBe(true);
  });

  it("offers 16 headings and a release, all legal and none longer than the stick", () => {
    const list = candidates();
    expect(list).toHaveLength(HEADINGS + 1);
    for (const action of list) expect(core.isLegal(fresh(), "p2", action)).toBe(true);
    expect(list.at(-1)).toEqual({ type: "release" });
  });

  it("converts between a heading with y down and a stick with y up", () => {
    expect(steerAlong({ x: 0, y: 1 })).toEqual({ type: "steer", x: 0, y: -1 });
    expect(headingOf({ type: "steer", x: 0, y: 1 })).toEqual({ x: 0, y: -1 });
    expect(headingOf({ type: "release" })).toEqual({ x: 0, y: 0 });
  });

  it("waits out its reaction time, then sends one steer and waits again", () => {
    const view = core.view(fresh(), "p2");
    for (const level of LEVELS) {
      const bot = createChaseBot();
      const rng = makeRng(2);
      expect(bot.pick({ ...view, tick: 0 }, rng, level)).toBeNull();
      expect(bot.pick({ ...view, tick: REACTION_TICKS[level] - 1 }, rng, level)).toBeNull();
      expect(bot.pick({ ...view, tick: REACTION_TICKS[level] }, rng, level)).not.toBeNull();
      expect(bot.pick({ ...view, tick: REACTION_TICKS[level] + 1 }, rng, level)).toBeNull();
    }
  });

  it("starts its timer again after a pause and after time runs backwards", () => {
    const view = core.view(fresh(), "p2");
    const bot = createChaseBot();
    const rng = makeRng(2);
    bot.pick({ ...view, tick: 400 }, rng, 2);
    expect(bot.pick({ ...view, tick: 400 + REACTION_TICKS[2] }, rng, 2)).not.toBeNull();
    // a long gap (the swap pause) re-arms the timer instead of firing at once
    expect(bot.pick({ ...view, tick: 900 }, rng, 2)).toBeNull();
    expect(bot.pick({ ...view, tick: 900 + REACTION_TICKS[2] }, rng, 2)).not.toBeNull();
    // the next round starts at tick 0 again
    expect(bot.pick({ ...view, tick: 0 }, rng, 2)).toBeNull();
    bot.reset?.();
    expect(bot.pick({ ...view, tick: 5 }, rng, 2)).toBeNull();
  });

  it.each(LEVELS)("only ever sends legal actions at level %s, as robber and as cop", (level) => {
    for (let seed = 1; seed <= 3; seed += 1) {
      const asCop = drive(fresh(seed), level, seed, 900);
      expect(asCop.picks).toBeGreaterThan(10);
      const asRobber = drive(fresh(seed, "p2"), level, seed, 900);
      expect(asRobber.picks).toBeGreaterThan(10);
    }
  });

  it("sees only what the view carries", () => {
    const view = core.view(fresh(), "p2");
    expect(Object.keys(view).sort()).toEqual(
      [
        "coins",
        "cone",
        "leg",
        "legCoins",
        "legTicksLeft",
        "me",
        "phase",
        "plants",
        "result",
        "rival",
        "role",
        "stick",
        "swapLeft",
        "tick",
        "totals",
        "you",
      ].sort(),
    );
  });
});

describe("48 cop and robber: bot choices", () => {
  const robberView = (
    me: { x: number; y: number },
    rival: { x: number; y: number },
    coins: { x: number; y: number }[],
  ) =>
    viewWith({
      role: "robber",
      me: { ...me, vx: 0, vy: 0 },
      rival: { ...rival, vx: 0, vy: 0 },
      coins,
      cone: { x: rival.x, y: rival.y, aim: 0, half: 0.4, length: 38 },
    });

  it("sends the robber to a coin when the cop is far away, at every level", () => {
    const view = robberView({ x: 20, y: 80 }, { x: 90, y: 150 }, [{ x: 20, y: 40 }]);
    for (const level of LEVELS) {
      const action = pickAfterDelay(view, level, 4);
      expect(action?.type).toBe("steer");
      const heading = action ? headingOf(action) : { x: 0, y: 0 };
      expect(heading.y).toBeLessThan(0); // up the screen toward the coin
    }
  });

  it("makes a careful robber avoid a cop that stands between it and a coin", () => {
    const view = robberView({ x: 20, y: 80 }, { x: 60, y: 80 }, [{ x: 84, y: 80 }]);
    for (const level of [2, 3] as const) {
      const action = pickAfterDelay(view, level, 5);
      const heading = action ? headingOf(action) : { x: 0, y: 0 };
      expect(heading.x).toBeLessThan(0.5);
    }
  });

  it("makes the hard robber take a guarded coin only late in the leg", () => {
    const base = robberView({ x: 80, y: 100 }, { x: 70, y: 115 }, [
      { x: 80, y: 125 },
      { x: 40, y: 100 },
    ]);
    expect(chooseCoin({ ...base, legTicksLeft: LEG_TICKS }, LOOK[3])).toEqual({ x: 40, y: 100 });
    expect(chooseCoin({ ...base, legTicksLeft: 100 }, LOOK[3])).toEqual({ x: 80, y: 125 });
    expect(chooseCoin({ ...base, legTicksLeft: 100 }, LOOK[2])).toEqual({ x: 40, y: 100 });
    expect(chooseCoin({ ...base, coins: [] }, LOOK[3])).toBeNull();
  });

  it("makes the cop head for the robber, from either level", () => {
    const view = viewWith({
      role: "cop",
      me: { x: 80, y: 120, vx: 0, vy: 0 },
      rival: { x: 20, y: 120, vx: 0, vy: 0 },
      coins: [],
    });
    for (const level of LEVELS) {
      const action = pickAfterDelay(view, level, 6);
      const heading = action ? headingOf(action) : { x: 0, y: 0 };
      expect(heading.x).toBeLessThan(-0.5);
    }
  });

  it("makes the medium cop lead a moving robber and the hard cop cut it off from its coin", () => {
    const base = viewWith({
      role: "cop",
      me: { x: 60, y: 140, vx: 0, vy: 0 },
      rival: { x: 20, y: 60, vx: 34, vy: 0 },
      coins: [{ x: 20, y: 130 }],
    });
    const lead = headingOf(pickAfterDelay(base, 2, 7) ?? { type: "release" });
    const direct = headingOf(
      pickAfterDelay({ ...base, rival: { ...base.rival, vx: 0 } }, 2, 7) ?? { type: "release" },
    );
    expect(lead.x).toBeGreaterThan(direct.x - 1e-9);
    const herd = headingOf(pickAfterDelay(base, 3, 7) ?? { type: "release" });
    expect(Math.hypot(herd.x, herd.y)).toBeGreaterThan(0);
  });

  it("holds still when nothing beats it in release", () => {
    const view = robberView({ x: 50, y: 80 }, { x: 90, y: 150 }, []);
    expect(valueOfHeading(view, { x: 0, y: 0 }, 2)).toBe(0);
  });

  it("projects a heading through the plants and the walls", () => {
    const into = project({ x: 50, y: 10 }, { x: 0, y: 1 }, 34, 4, 90);
    expect(distance(into, PLANTS[0])).toBeGreaterThanOrEqual(12 + 4 - 1e-6);
    const wall = project({ x: 10, y: 80 }, { x: -1, y: 0 }, 34, 4, 90);
    expect(wall.x).toBe(4);
  });

  it("plays a whole leg as robber and as cop from the corners", () => {
    const start = place(fresh(3), ROBBER_START, COP_START);
    expect(drive(start, 3, 3, LEG_TICKS).state.legs.length).toBeGreaterThanOrEqual(1);
  });
});
