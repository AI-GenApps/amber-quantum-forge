import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { bladeBot, createBladeBot, incomingX } from "./bot";
import { BOT_PATIENCE, BOT_TUNING, HAND_MAX, HAND_MIN, THROW_MIN_SWIPE } from "./constants";
import { fresh, makeRng, send, wait } from "./fixtures";
import { core } from "./index";
import type { Blade, BladeAction, BladeState, BladeTossView } from "./types";

const levels = [1, 2, 3] as const;

const flightBlade = (x: number, y: number, vx: number, vy: number): Blade => {
  const speed = Math.hypot(vx, vy) || 1;
  return { mode: "flight", x, y, dx: vx / speed, dy: vy / speed, vx, vy, timer: 0 };
};

/** A state where seat 2's blade is flying down the field toward seat 1's guard line. */
const incoming = (x = 50): BladeState => {
  const state = fresh();
  return { ...state, blades: { ...state.blades, p2: flightBlade(x, 60, 0, 150) } };
};

const view = (s: BladeState, seat: "p1" | "p2" = "p1"): BladeTossView => core.view(s, seat);

describe("113 Blade Toss bot reading", () => {
  it("extrapolates a blade in flight to the guard line", () => {
    const v = view(incoming(70));
    expect(incomingX(v, v.rival.blade)).toBeCloseTo(70, 6);
    const slanted = fresh();
    const tilt = { ...slanted, blades: { ...slanted.blades, p2: flightBlade(80, 60, 30, 150) } };
    const tv = view(tilt);
    expect(incomingX(tv, tv.rival.blade)).toBeGreaterThan(80);
  });

  it("sees no danger in a blade that is away, in hand or has already passed", () => {
    const v = view(fresh());
    expect(incomingX(v, v.rival.blade)).toBeNull();
    const back = view({
      ...fresh(),
      blades: { ...fresh().blades, p2: flightBlade(50, 60, 0, -150) },
    });
    expect(incomingX(back, back.rival.blade)).toBeNull();
    const past = view({
      ...fresh(),
      blades: { ...fresh().blades, p2: flightBlade(50, 170, 0, 150) },
    });
    expect(incomingX(past, past.rival.blade)).toBeNull();
  });
});

describe("113 Blade Toss bot defence", () => {
  const follow = (level: 1 | 2 | 3, state: BladeState, steps: number, seed = 1): BladeState => {
    const bot = createBladeBot();
    const rng = makeRng(seed);
    let current = state;
    for (let i = 0; i < steps; i += 1) {
      const action = bot.pick(view(current), rng, level);
      if (action?.type === "move") current = send(current, "p1", action);
      current = wait(current, 1);
    }
    return current;
  };

  it("moves its hand to meet a blade coming at it (hard, always)", () => {
    const state = follow(3, wait(incoming(80), 0), 20);
    expect(state.hands.p1.want).toBeGreaterThan(70);
    expect(state.hands.p1.want).toBeLessThanOrEqual(HAND_MAX);
  });

  it("parries a throw at medium and hard when the hand has time", () => {
    for (const level of [2, 3] as const) {
      let state = incoming(75);
      const bot = createBladeBot();
      const rng = makeRng(level);
      for (let i = 0; i < 120 && state.blades.p2.mode === "flight"; i += 1) {
        const action = bot.pick(view(state), rng, level);
        if (action?.type === "move") state = send(state, "p1", action);
        state = wait(state, 1);
      }
      expect(state.points.p2).toBe(0);
      expect(state.blades.p2.mode).toBe("dropped");
    }
  });

  it("defends only some throws at level 1", () => {
    const chances = BOT_TUNING[1].parry;
    expect(chances).toBeGreaterThan(0.2);
    expect(chances).toBeLessThan(0.5);
    let defended = 0;
    for (let seed = 1; seed <= 24; seed += 1) {
      const state = follow(1, { ...incoming(90), throws: { p1: 0, p2: seed } }, 40, seed);
      if (state.hands.p1.want > 80) defended += 1;
    }
    expect(defended).toBeGreaterThan(2);
    expect(defended).toBeLessThan(22);
  });

  it("reads the blade late: a harder bot reacts sooner", () => {
    const reactTick = (level: 1 | 2 | 3): number => {
      const bot = createBladeBot();
      const rng = makeRng(2);
      let state = { ...incoming(90), throws: { p1: 0, p2: 1 } };
      for (let i = 0; i < 40; i += 1) {
        const action = bot.pick(view(state), rng, level);
        if (action?.type === "move") return i;
        state = wait(state, 1);
      }
      return 99;
    };
    expect(reactTick(3)).toBeLessThan(reactTick(2));
    expect(reactTick(2)).toBeLessThan(reactTick(1));
  });
});

describe("113 Blade Toss bot attack", () => {
  it("easy throws as soon as its blade is ready", () => {
    const bot = createBladeBot();
    const rng = makeRng(1);
    const picks = Array.from({ length: 5 }, (_, i) => bot.pick(view(wait(fresh(), i)), rng, 1));
    expect(picks.some((a) => a?.type === "throw")).toBe(true);
  });

  it("every throw it makes is legal and aimed at the rival's end, at every level", () => {
    for (const level of levels) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const state = wait(fresh(seed), 5);
        const bot = createBladeBot();
        const rng = makeRng(seed);
        for (let i = 0; i < BOT_PATIENCE * 3; i += 1) {
          const now = wait(state, i);
          for (const seat of ["p1", "p2"] as const) {
            const action = bot.pick(view(now, seat), rng, level);
            if (action === null) continue;
            expect(core.isLegal(now, seat, action)).toBe(true);
            if (action.type === "throw") {
              expect(action.dy).toBeLessThan(0);
              expect(action.speed).toBeGreaterThanOrEqual(THROW_MIN_SWIPE);
              expect(Math.hypot(action.dx, action.dy)).toBeCloseTo(1, 6);
            }
          }
        }
      }
    }
  });

  it("medium waits for a safe moment, then throws anyway once its patience runs out", () => {
    const bot = createBladeBot();
    const rng = makeRng(5);
    let thrown = -1;
    for (let i = 0; i < BOT_PATIENCE * 2 + 5 && thrown < 0; i += 1) {
      const action = bot.pick(view(wait(fresh(), i)), rng, 2);
      if (action?.type === "throw") thrown = i;
    }
    expect(thrown).toBeGreaterThanOrEqual(BOT_PATIENCE);
  });

  it("medium throws at once when the rival's blade is in flight", () => {
    const bot = createBladeBot();
    const rng = makeRng(5);
    let state = { ...fresh(), blades: { ...fresh().blades, p2: flightBlade(50, 100, 0, -150) } };
    let action: BladeAction | null = null;
    for (let i = 0; i < 30 && action?.type !== "throw"; i += 1) {
      state = wait(state, 1);
      action = bot.pick(view(state), rng, 2);
    }
    expect(action?.type).toBe("throw");
  });

  it("hard throws into a gap where the rival has no guard for the whole crossing", () => {
    const bot = createBladeBot();
    const rng = makeRng(5);
    const dropped: Blade = {
      mode: "dropped",
      x: 30,
      y: 60,
      dx: 0,
      dy: -1,
      vx: 0,
      vy: 0,
      timer: 60,
    };
    let state = { ...fresh(), blades: { ...fresh().blades, p2: dropped } };
    let thrown: BladeAction | null = null;
    for (let i = 0; i < 40 && thrown === null; i += 1) {
      const action = bot.pick(view(state), rng, 3);
      if (action?.type === "throw") thrown = action;
      else if (action?.type === "move") state = send(state, "p1", action);
      state = wait({ ...state, blades: { ...state.blades, p2: { ...dropped, timer: 60 } } }, 1);
    }
    expect(thrown?.type).toBe("throw");
  });

  it("hard does not throw into a gap that is closing", () => {
    const bot = createBladeBot();
    const rng = makeRng(5);
    const closing: Blade = {
      mode: "dropped",
      x: 30,
      y: 60,
      dx: 0,
      dy: -1,
      vx: 0,
      vy: 0,
      timer: 20,
    };
    const state = { ...fresh(), blades: { ...fresh().blades, p2: closing } };
    for (let i = 0; i < 20; i += 1) {
      const action = bot.pick(view({ ...state, tick: i }), rng, 3);
      expect(action?.type).not.toBe("throw");
    }
  });

  it("hard sends the hand to the far side first, as a fake, then throws", () => {
    const bot = createBladeBot();
    const rng = makeRng(8);
    const dropped: Blade = {
      mode: "dropped",
      x: 30,
      y: 60,
      dx: 0,
      dy: -1,
      vx: 0,
      vy: 0,
      timer: 70,
    };
    let state = { ...fresh(), blades: { ...fresh().blades, p2: dropped } };
    const kinds: string[] = [];
    for (let i = 0; i < 80; i += 1) {
      const action = bot.pick(view(state), rng, 3);
      if (action) {
        kinds.push(action.type);
        if (action.type === "move") state = send(state, "p1", action);
      }
      state = wait({ ...state, blades: { ...state.blades, p2: { ...dropped, timer: 72 } } }, 1);
    }
    expect(kinds).toContain("move");
    expect(kinds).toContain("throw");
  });

  it("does nothing once the round is over, and forgets on reset", () => {
    const bot = createBladeBot();
    expect(bot.pick(view({ ...fresh(), winner: "p1" }), makeRng(1), 3)).toBeNull();
    expect(bot.pick(view({ ...fresh(), draw: true }), makeRng(1), 3)).toBeNull();
    bot.pick(view(wait(fresh(), 50)), makeRng(1), 2);
    bot.reset?.();
    expect(bot.pick(view(fresh()), makeRng(1), 2)).toBeNull();
  });

  it("starts afresh when time runs backwards without a reset", () => {
    const bot = createBladeBot();
    const rng = makeRng(2);
    bot.pick(view(wait(fresh(), 400)), rng, 2);
    expect(bot.pick(view(fresh()), rng, 2)).toBeNull();
  });

  it("does not send a move to where the hand is already heading", () => {
    const bot = createBladeBot();
    const rng = makeRng(1);
    let state = incoming(80);
    state = send(state, "p1", { type: "move", x: (80 - HAND_MIN) / (HAND_MAX - HAND_MIN) });
    for (let i = 0; i < 25; i += 1) {
      const action = bot.pick(view(state), rng, 3);
      expect(action?.type).not.toBe("move");
      state = wait(state, 1);
      state = { ...state, blades: { ...state.blades, p2: flightBlade(80, 60, 0, 0.0001) } };
    }
  });
});

describe("113 Blade Toss bot in a match", () => {
  it("is the bot the core ships with and acts for seat 2 in a bot match", () => {
    expect(core.bot).toBe(bladeBot);
    for (const level of BOT_LEVELS) {
      const runner = createMatchRunner({ core, seed: 31, mode: "bot", level, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) runner.tick();
      expect(runner.log().some((entry) => entry.bot && entry.seat === "p2")).toBe(true);
    }
  });
});
