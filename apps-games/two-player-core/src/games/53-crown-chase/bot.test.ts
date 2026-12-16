import { describe, expect, it } from "vitest";
import {
  candidatesFor,
  createCrownBot,
  HEADINGS,
  headingOf,
  IDLE_WHILE_IMMUNE,
  NOISE,
  REACTION_TICKS,
  steerAlong,
} from "./bot";
import { bare, fresh, holding, makeRng, place, send, stick, wait } from "./helpers.testkit";
import { type CrownState, type CrownView, core } from "./index";
import { LOOK, valueOfHeading } from "./lookahead";

const LEVELS = [1, 2, 3] as const;

/** Seat 2's bot against a seat 1 that wanders; every action it picks must be legal. */
const drive = (state: CrownState, level: 1 | 2 | 3, seed: number, steps: number) => {
  const bot = createCrownBot();
  const rng = makeRng(seed);
  let next = state;
  const actions: { tick: number; action: ReturnType<typeof headingOf> }[] = [];
  for (let i = 0; i < steps && next.result === null; i += 1) {
    if (i % 90 === 0) next = stick(next, "p1", Math.cos(i), Math.sin(i));
    const action = bot.pick(core.view(next, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(next, "p2", action)).toBe(true);
      if (action.type === "steer")
        expect(Math.hypot(action.x, action.y)).toBeLessThanOrEqual(1 + 1e-9);
      actions.push({ tick: next.tick, action: headingOf(action) });
      next = send(next, "p2", action);
    }
    next = wait(next, 1);
  }
  return { state: next, actions };
};

/** A view for seat 1 with the given positions (seat 1 frame, y down). */
const viewWith = (patch: Partial<CrownView>, state: CrownState = bare()): CrownView => ({
  ...core.view(state, "p1"),
  ...patch,
});

const pickAt = (view: CrownView, level: 1 | 2 | 3, seed = 1) => {
  const bot = createCrownBot();
  bot.pick({ ...view, tick: 0 }, makeRng(seed), level); // sets its reaction timer
  return bot.pick({ ...view, tick: REACTION_TICKS[level] }, makeRng(seed), level);
};

describe("53 crown chase: bot", () => {
  it("is on the core and silent once the round is decided", () => {
    expect(core.bot).toBeDefined();
    const done = { ...fresh(), result: "p1" as const };
    for (const level of LEVELS) {
      expect(createCrownBot().pick(core.view(done, "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it("reacts faster, errs less and looks further at higher levels", () => {
    expect(REACTION_TICKS[1]).toBeGreaterThan(REACTION_TICKS[2]);
    expect(REACTION_TICKS[2]).toBeGreaterThan(REACTION_TICKS[3]);
    expect(NOISE[1].noise).toBeGreaterThan(NOISE[2].noise);
    expect(NOISE[2].noise).toBeGreaterThan(NOISE[3].noise);
    expect(LOOK[1].segments * LOOK[1].ticks).toBeLessThan(LOOK[2].segments * LOOK[2].ticks);
    expect(LOOK[1].obstacles).toBe(false);
    expect(LOOK[2].obstacles && LOOK[3].obstacles).toBe(true);
    expect(LOOK[3].branching && LOOK[3].tactical).toBe(true);
    expect(LOOK[2].branching || LOOK[2].tactical).toBe(false);
    expect(IDLE_WHILE_IMMUNE).toBe(0.2);
  });

  it("offers headings round the compass plus a stop, all within the speed cap", () => {
    for (const level of LEVELS) {
      const list = candidatesFor(level);
      expect(list).toHaveLength(HEADINGS[level] + 1);
      expect(list[list.length - 1]).toEqual({ type: "release" });
      for (const action of list.slice(0, -1)) {
        if (action.type !== "steer") throw new Error("expected a steer");
        expect(Math.hypot(action.x, action.y)).toBeCloseTo(1, 9);
      }
    }
    expect(HEADINGS[1]).toBe(16);
    expect(steerAlong({ x: 0, y: 1 })).toEqual({ type: "steer", x: 0, y: -1 });
    expect(headingOf({ type: "steer", x: 0.5, y: 1 })).toEqual({ x: 0.5, y: -1 });
    expect(headingOf({ type: "release" })).toEqual({ x: 0, y: 0 });
  });

  it("waits its reaction time before the first move", () => {
    for (const level of LEVELS) {
      const first = drive(fresh(2), level, 2, 200).actions[0];
      expect(first?.tick).toBe(REACTION_TICKS[level]);
    }
  });

  it("decides again every reaction time and not in between", () => {
    const { actions } = drive(fresh(3), 2, 3, 120);
    expect(actions.map((a) => a.tick)).toEqual(
      Array.from(
        { length: Math.floor(119 / REACTION_TICKS[2]) },
        (_, i) => (i + 1) * REACTION_TICKS[2],
      ),
    );
  });

  it.each(LEVELS)("level %s only submits inputs the rules accept, for whole rounds", (level) => {
    let sent = 0;
    for (let seed = 1; seed <= 4; seed += 1)
      sent += drive(fresh(seed), level, seed, 1500).actions.length;
    expect(sent).toBeGreaterThan(20);
  });

  it("forgets its timer when a new round starts without a reset", () => {
    const bot = createCrownBot();
    const rng = makeRng(1);
    expect(bot.pick(viewWith({ tick: 100 }), rng, 2)).toBeNull();
    expect(bot.pick(viewWith({ tick: 112 }), rng, 2)).not.toBeNull();
    expect(bot.pick(viewWith({ tick: 0 }), rng, 2)).toBeNull();
    expect(bot.pick(viewWith({ tick: 12 }), rng, 2)).not.toBeNull();
  });

  it("is deterministic for a seed", () => {
    const a = drive(fresh(4), 3, 9, 600);
    const b = drive(fresh(4), 3, 9, 600);
    expect(a).toEqual(b);
  });
});

describe("53 crown chase: what the bot goes for", () => {
  const dot = (action: ReturnType<typeof pickAt>, to: { x: number; y: number }) => {
    if (action === null || action.type !== "steer") return 0;
    const h = headingOf(action);
    return h.x * to.x + h.y * to.y;
  };
  const trials = (level: 1 | 2 | 3, view: CrownView, to: { x: number; y: number }, n = 12) =>
    Array.from({ length: n }, (_, i) => dot(pickAt(view, level, i + 1), to)).filter((d) => d > 0.5)
      .length;

  it("runs for the crown while it lies", () => {
    const view = viewWith({
      me: { x: 50, y: 130, vx: 0, vy: 0 },
      rival: { x: 20, y: 30, vx: 0, vy: 0 },
    });
    for (const level of LEVELS)
      expect(trials(level, view, { x: 0, y: -1 })).toBeGreaterThanOrEqual(9);
  });

  it("chases the holder", () => {
    const view = viewWith({
      me: { x: 20, y: 120, vx: 0, vy: 0 },
      rival: { x: 80, y: 60, vx: 0, vy: 0 },
      crown: { x: 80, y: 60, holder: "rival" },
    });
    const to = { x: 60 / Math.hypot(60, 60), y: -60 / Math.hypot(60, 60) };
    for (const level of LEVELS) expect(trials(level, view, to)).toBeGreaterThanOrEqual(9);
  });

  it("leads its target: aims ahead of a holder that runs, at medium and hard", () => {
    const view = viewWith({
      me: { x: 50, y: 130, vx: 0, vy: 0 },
      rival: { x: 50, y: 60, vx: 36, vy: 0 },
      crown: { x: 50, y: 60, holder: "rival" },
    });
    for (const level of [2, 3] as const) {
      expect(trials(level, view, { x: 0.3, y: -0.9 }, 12)).toBeGreaterThanOrEqual(8);
    }
  });

  it("flees from the rival while it holds the crown", () => {
    const view = viewWith({
      me: { x: 50, y: 100, vx: 0, vy: 0 },
      rival: { x: 50, y: 70, vx: 0, vy: 0 },
      crown: { x: 50, y: 100, holder: "you" },
    });
    for (const level of LEVELS)
      expect(trials(level, view, { x: 0, y: 1 })).toBeGreaterThanOrEqual(8);
  });

  it("stays out of corners at medium and hard, but not at easy", () => {
    const view = viewWith({
      me: { x: 16, y: 24, vx: 0, vy: 0 },
      rival: { x: 36, y: 44, vx: 0, vy: 0 },
      crown: { x: 16, y: 24, holder: "you" },
    });
    const corner = { x: -Math.SQRT1_2, y: -Math.SQRT1_2 };
    const best = (level: 1 | 2 | 3) => {
      const ranked = candidatesFor(level)
        .map((action) => headingOf(action))
        .map((h) => ({ h, value: valueOfHeading(view, h, level) }))
        .sort((p, q) => q.value - p.value);
      const { h } = ranked[0] as { h: { x: number; y: number } };
      return h.x * corner.x + h.y * corner.y;
    };
    expect(best(1)).toBeGreaterThan(0.9);
    expect(best(2)).toBeLessThan(0.5);
    expect(best(3)).toBeLessThan(0.9);
  });

  it("wastes some of its immunity standing still at easy only", () => {
    const view = viewWith({
      me: { x: 50, y: 100, vx: 0, vy: 0 },
      rival: { x: 50, y: 60, vx: 0, vy: 0 },
      crown: { x: 50, y: 100, holder: "you" },
      immune: { you: 40, rival: 0 },
    });
    const stops = (level: 1 | 2 | 3) =>
      Array.from({ length: 200 }, (_, i) => pickAt(view, level, i + 1)).filter(
        (a) => a?.type === "release",
      ).length;
    expect(stops(1)).toBeGreaterThan(15);
    expect(stops(1)).toBeLessThan(90);
    expect(stops(3)).toBeLessThan(stops(1));
  });

  it("scores the heading toward the crown above the heading away, at every level", () => {
    const view = viewWith({
      me: { x: 50, y: 130, vx: 0, vy: 0 },
      rival: { x: 50, y: 30, vx: 0, vy: 0 },
    });
    for (const level of LEVELS) {
      expect(valueOfHeading(view, { x: 0, y: -1 }, level)).toBeGreaterThan(
        valueOfHeading(view, { x: 0, y: 1 }, level),
      );
    }
  });

  it("keeps an obstacle between itself and the rival at hard", () => {
    const view = viewWith({
      me: { x: 50, y: 120, vx: 0, vy: 0 },
      rival: { x: 50, y: 70, vx: 0, vy: 0 },
      crown: { x: 50, y: 120, holder: "you" },
      obstacles: [{ kind: "bush", x: 50, y: 95, size: 6 }],
    });
    const still = { x: 0, y: 0 };
    expect(valueOfHeading(view, still, 3)).toBeGreaterThan(
      valueOfHeading({ ...view, obstacles: [] }, still, 3),
    );
  });

  it("waits out the holder's shield at hard: it wants a 10 unit standoff while the crown is protected", () => {
    const base = viewWith({
      me: { x: 50, y: 80, vx: 0, vy: 0 },
      rival: { x: 50, y: 60, vx: 0, vy: 0 },
      crown: { x: 50, y: 60, holder: "rival" },
    });
    const shielded = { ...base, immune: { you: 0, rival: 80 } };
    const closer = { x: 0, y: -1 };
    expect(valueOfHeading(shielded, closer, 3)).toBeCloseTo(
      valueOfHeading(base, closer, 3) + 10,
      9,
    );
    // a shielded holder cannot be robbed, so reaching it earns nothing at medium
    expect(valueOfHeading(shielded, closer, 2)).toBeLessThan(valueOfHeading(base, closer, 2));
  });

  it("does not stand in the open next to an unprotected rival while holding", () => {
    const view = viewWith({
      me: { x: 50, y: 100, vx: 0, vy: 0 },
      rival: { x: 50, y: 92, vx: 0, vy: 0 },
      crown: { x: 50, y: 100, holder: "you" },
    });
    expect(valueOfHeading(view, { x: 0, y: 1 }, 2)).toBeGreaterThan(
      valueOfHeading(view, { x: 0, y: -1 }, 2),
    );
  });

  it("plays on a placed state without error: holder pinned near a wall", () => {
    const state = holding(place(place(bare(fresh(3)), "p1", 6, 150), "p2", 40, 100), "p2");
    for (const level of LEVELS)
      expect(drive(state, level, 5, 300).actions.length).toBeGreaterThan(0);
  });
});
