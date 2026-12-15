import { describe, expect, it } from "vitest";
import { standing } from "./avatar";
import { flightPath, stepBall } from "./ball";
import { createRagBot, RAG_TUNING } from "./bot";
import { clear, fresh, hop, makeRng, send, wait, withAvatar, withBall } from "./helpers.testkit";
import { core, type RagAction, type RagState } from "./index";
import { MAX_DELAY, makePlan, outcomeOf, planPath, valueOfOutcome } from "./plan";

const LEVELS = [1, 2, 3] as const;
type Level = (typeof LEVELS)[number];

/** The bot for `seat` plays against a rival who hops now and then; every pick must be legal. */
const drive = (seat: "p1" | "p2", level: Level, seed: number, steps: number) => {
  const other = seat === "p1" ? "p2" : "p1";
  const bot = createRagBot();
  const rng = makeRng(seed);
  const ctx = { rng: makeRng(seed + 1) };
  let state: RagState = fresh(seed);
  const picked: RagAction[] = [];
  for (let i = 0; i < steps && state.result === null; i += 1) {
    if (i % 53 === 0 && core.isLegal(state, other, { type: "hop", dir: i % 2 === 0 ? 1 : -1 })) {
      state = hop(state, other, i % 2 === 0 ? 1 : -1);
    }
    const action = bot.pick(core.view(state, seat), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, seat, action)).toBe(true);
      picked.push(action);
      state = send(state, seat, action);
    }
    state = core.step?.(state, ctx) ?? state;
  }
  return { state, picked };
};

describe("62 rag kick: bot legality", () => {
  it("is on the core", () => {
    expect(core.bot).toBeDefined();
  });

  it.each(LEVELS)("only sends legal hops at level %s, from either seat", (level) => {
    for (const seat of ["p1", "p2"] as const) {
      const { picked } = drive(seat, level, 10 + level, 1800);
      expect(picked.length).toBeGreaterThan(0);
      for (const action of picked) expect(action.type).toBe("hop");
    }
  });

  it("does nothing while it cannot hop or after the round", () => {
    const bot = createRagBot();
    const rng = makeRng(1);
    const hopping = hop(fresh(), "p1");
    expect(bot.pick(core.view(hopping, "p1"), rng, 3)).toBeNull();
    const over = wait(withBall(clear(fresh()), { x: 150, y: 40, vx: 90 }), 30);
    expect(over.result).not.toBeNull();
    expect(bot.pick(core.view(over, "p1"), rng, 3)).toBeNull();
  });

  it("starts afresh when time runs backwards or on reset", () => {
    const bot = createRagBot();
    const rng = makeRng(2);
    const state = wait(fresh(), 40);
    bot.pick(core.view(state, "p1"), rng, 2);
    expect(() => bot.pick(core.view(fresh(), "p1"), rng, 2)).not.toThrow();
    bot.reset?.();
    expect(() => bot.pick(core.view(state, "p1"), rng, 2)).not.toThrow();
  });

  it("is repeatable for the same seed", () => {
    const a = drive("p1", 3, 4, 1200).picked;
    const b = drive("p1", 3, 4, 1200).picked;
    expect(a).toEqual(b);
  });

  it("can flip a hop's direction at level 1 only", () => {
    expect(RAG_TUNING[1].wrongWay).toBeGreaterThan(0);
    expect(RAG_TUNING[2].wrongWay).toBe(0);
    expect(RAG_TUNING[3].wrongWay).toBe(0);
    expect(RAG_TUNING[1].lag).toBeGreaterThan(RAG_TUNING[2].lag);
    expect(RAG_TUNING[2].lag).toBeGreaterThan(RAG_TUNING[3].lag);
  });
});

describe("62 rag kick: bot play", () => {
  it("kicks a ball in front of it forward at level 3 when it can see it coming", () => {
    let state = withAvatar(clear(fresh()), "p1", { x: 50 });
    state = withBall(state, { x: 62, y: 5, vx: -4 });
    const bot = createRagBot();
    const rng = makeRng(3);
    const ctx = { rng: makeRng(1) };
    let hopped = false;
    for (let i = 0; i < 120 && !hopped; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action) {
        hopped = true;
        state = send(state, "p1", action);
      }
      state = core.step?.(state, ctx) ?? state;
    }
    expect(hopped).toBe(true);
  });

  it("clears a ball that is heading for its own end", () => {
    for (const level of [2, 3] as const) {
      let state = withAvatar(clear(fresh()), "p1", { x: 25 });
      state = withBall(state, { x: 45, y: 30, vx: -50, vy: 0 });
      const bot = createRagBot();
      const rng = makeRng(3);
      const ctx = { rng: makeRng(1) };
      let hops = 0;
      for (let i = 0; i < 150 && state.result === null; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, level);
        if (action) {
          state = send(state, "p1", action);
          hops += 1;
        }
        state = core.step?.(state, ctx) ?? state;
      }
      expect(hops).toBeGreaterThanOrEqual(1);
      expect(state.result).not.toBe("p2");
      expect(state.ball.x).toBeGreaterThan(60);
    }
  });

  it("goes for a goal when a ball is there to be kicked", () => {
    let state = withAvatar(clear(fresh()), "p1", { x: 35 });
    state = withBall(state, { x: 60, y: 10, vx: -30, vy: 20 });
    const bot = createRagBot();
    const rng = makeRng(3);
    const ctx = { rng: makeRng(1) };
    for (let i = 0; i < 150 && state.result === null; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action) state = send(state, "p1", action);
      state = core.step?.(state, ctx) ?? state;
    }
    expect(state.result).toBe("p1");
  });
});

describe("62 rag kick: the plan", () => {
  it("light flight agrees with the kit: goals, own goals and misses", () => {
    expect(outcomeOf({ x: 120, y: 40, vx: 70, vy: 10 }).kind).toBe("fwd");
    expect(outcomeOf({ x: 40, y: 40, vx: -70, vy: 10 }).kind).toBe("back");
    expect(outcomeOf({ x: 80, y: 4, vx: 0, vy: 0 }).kind).toBe("none");
    // a low ball bounces off the wall instead of scoring
    expect(outcomeOf({ x: 140, y: 5, vx: 90, vy: 0 }).kind).not.toBe("fwd");
    expect(outcomeOf({ x: 20, y: 5, vx: -90, vy: 0 }).kind).not.toBe("back");
    // a ball hit up at the ceiling comes back down
    expect(outcomeOf({ x: 80, y: 70, vx: 0, vy: 200 }).kind).toBe("none");
    // a ball rolling on the ground slows
    expect(outcomeOf({ x: 80, y: 4, vx: 20, vy: 0 }).kind).toBe("none");
  });

  it("follows the kit's ball closely over a short flight", () => {
    const rng = makeRng(1);
    const start = { x: 60, y: 30, vx: 40, vy: 20 };
    const path = flightPath(start, 40, rng);
    let ball = start;
    for (let i = 0; i < 40; i += 1) ball = stepBall(ball, rng);
    expect(path[40]).toEqual(ball);
    const x = outcomeOf({ x: 100, y: 30, vx: 50, vy: 30 });
    expect(x.kind).toBe("fwd");
    expect(x.height).toBeGreaterThan(18);
  });

  it("values goals above pushes and own goals below everything", () => {
    const m = { x: 0, y: 0, vx: 50, vy: 0 };
    const goal = valueOfOutcome({ kind: "fwd", height: 30 }, m, true);
    const own = valueOfOutcome({ kind: "back", height: 30 }, m, true);
    const none = valueOfOutcome({ kind: "none", height: 0 }, m, true);
    expect(goal).toBeGreaterThan(none);
    expect(none).toBeGreaterThan(own);
    expect(valueOfOutcome({ kind: "fwd", height: 30 }, m, false)).toBeLessThan(1);
  });

  it("finds a profitable hop for a ball lying in front of the avatar", () => {
    const rng = makeRng(1);
    const me = standing(50);
    const path = planPath({ x: 63, y: 5, vx: 0, vy: 0 }, 0, rng);
    const plan = makePlan(0, me, path, 0, true);
    expect(plan.table["1"]).toHaveLength(MAX_DELAY + 1);
    expect(Math.max(...plan.table["1"])).toBeGreaterThan(0);
    expect(Math.max(...plan.table["-1"])).toBeLessThanOrEqual(Math.max(...plan.table["1"]));
    const hopping = makePlan(0, { ...me, hop: 3 }, path, 0, true);
    expect(hopping.table["1"].every((v) => v === 0)).toBe(true);
  });
});
