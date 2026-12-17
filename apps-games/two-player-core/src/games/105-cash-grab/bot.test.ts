import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { CASH_LEVELS, choosePiece, FRESH_STEPS, GOAL, NOTE_SPREAD } from "./bot-plan";
import { GRIP_SPEED, HALF, HEIGHT, ROUND_TICKS, STEPS_PER_SECOND } from "./constants";
import { core, createCashBot } from "./index";
import { fresh, makeRng, piece, table } from "./test-helpers";
import type { CashAction, CashState, CashView, LootView } from "./types";

const view = (loot: Partial<LootView>[], tick = 0, extra: Partial<CashView> = {}): CashView => ({
  you: "p2",
  tick,
  ticksLeft: ROUND_TICKS - tick,
  over: false,
  banks: { p1: 0, p2: 0 },
  fingers: [],
  events: [],
  ...extra,
  loot: loot.map((l, i) => ({
    id: i + 1,
    kind: "coin",
    x: 180,
    y: 450,
    holder: null,
    lifted: false,
    dropped: false,
    droppedAt: null,
    ...l,
  })),
});

/** A bot that has seen its first step, so it is ready to pick by tick 500. */
const armed = (level: BotLevel = 3) => {
  const bot = createCashBot();
  bot.pick(view([], 0), makeRng(0), level);
  return bot;
};

/** Plays one seat's bot alone (the other seat idle) and checks every input with the rules. */
const solo = (level: BotLevel, seed: number, steps = ROUND_TICKS) => {
  const bot = createCashBot();
  const botRng = makeRng(seed + 99);
  const rng = makeRng(seed);
  let state: CashState = fresh(seed);
  let accepted = 0;
  let longest = 0;
  const kinds = new Set<string>();
  for (let i = 0; i < steps && !state.over; i += 1) {
    const action = bot.pick(core.view(state, "p1"), botRng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p1", action)).toBe(true);
      kinds.add(action.type);
      if (action.type === "move") {
        const finger = state.fingers.p1.find((f) => f.id === action.id);
        longest = Math.max(
          longest,
          Math.hypot(action.x - (finger?.x ?? 0), action.y - (finger?.y ?? 0)),
        );
      }
      state = core.apply(state, "p1", action, { rng });
      accepted += 1;
    }
    state = core.step?.(state, { rng }) ?? state;
  }
  return { state, accepted, longest, kinds };
};

describe("105 cash grab: bot settings", () => {
  it("gets slower and less careful the lower the level, and never beats the 700 pt/s cap", () => {
    expect(CASH_LEVELS[1].retarget).toBeGreaterThan(CASH_LEVELS[2].retarget);
    expect(CASH_LEVELS[2].retarget).toBeGreaterThan(CASH_LEVELS[3].retarget);
    expect(CASH_LEVELS[1]).toMatchObject({ speed: 160, noteChance: 0.3, steals: false });
    expect(CASH_LEVELS[2]).toMatchObject({ speed: 240, noteChance: 1, steals: true });
    expect(CASH_LEVELS[3]).toMatchObject({ speed: 320, noteChance: 1, steals: true });
    for (const level of BOT_LEVELS) expect(CASH_LEVELS[level].speed).toBeLessThan(GRIP_SPEED);
  });
});

describe("105 cash grab: choosing a piece", () => {
  it("only looks at free pieces in its own half", () => {
    const loot = [{ y: HALF - 10 }, { y: HALF }, { y: 500, holder: "rival" as const }];
    for (const level of BOT_LEVELS) expect(choosePiece(view(loot), level, true)).toBeNull();
  });

  it("easy takes the nearest piece to its safe and ignores dropped ones", () => {
    const v = view([{ y: 350 }, { y: 450 }, { y: 560, dropped: true, droppedAt: 0 }]);
    expect(choosePiece(v, 1, true)?.id).toBe(2);
    expect(choosePiece(v, 2, true)?.id).toBe(3);
  });

  it("easy skips banknotes when its roll says no", () => {
    const v = view([{ kind: "note", y: 560 }, { y: 400 }]);
    expect(choosePiece(v, 1, false)?.id).toBe(2);
    expect(choosePiece(v, 1, true)?.id).toBe(1);
    expect(choosePiece(view([{ kind: "note" }]), 1, false)).toBeNull();
  });

  it("medium and hard weigh value against distance, notes included", () => {
    const v = view([{ y: 560 }, { kind: "note", y: 420 }, { kind: "note", y: 360, x: 20 }]);
    expect(choosePiece(v, 2, true)?.id).toBe(2);
    expect(choosePiece(v, 3, true)?.id).toBe(2);
  });

  it("hard gives a freshly dropped piece extra weight; medium does not", () => {
    const tick = 1000;
    const pair = (droppedAt: number) => [
      { kind: "note" as const, y: 500 },
      { kind: "note" as const, y: 490, dropped: true, droppedAt },
    ];
    expect(choosePiece(view(pair(tick - 10), tick), 2, true)?.id).toBe(1);
    expect(choosePiece(view(pair(tick - 10), tick), 3, true)?.id).toBe(2);
    // a stale drop (older than the fresh span) gets no bonus
    expect(choosePiece(view(pair(tick - FRESH_STEPS - 1), tick), 3, true)?.id).toBe(1);
  });
});

describe("105 cash grab: bot behaviour", () => {
  it("does nothing before its retarget delay, and nothing once the round is over", () => {
    const bot = createCashBot();
    const rng = makeRng(1);
    const v = view([{ y: 450 }], 0);
    for (const level of BOT_LEVELS) {
      bot.reset?.();
      expect(bot.pick(v, rng, level)).toBeNull();
      expect(bot.pick(view([{ y: 450 }], CASH_LEVELS[level].retarget - 1), rng, level)).toBeNull();
    }
    expect(bot.pick(view([{ y: 450 }], 5000, { over: true }), rng, 3)).toBeNull();
  });

  it("lands one finger on a coin and two on a note, one after the other", () => {
    const rng = makeRng(2);
    const coin = armed();
    const first = coin.pick(view([{ y: 450, x: 100 }], 500), rng, 3);
    expect(first).toEqual({ type: "down", id: 0, x: 100, y: 450 });
    const noteBot = armed();
    const a = noteBot.pick(view([{ kind: "note", y: 450, x: 100 }], 500), rng, 3);
    expect(a).toEqual({ type: "down", id: 0, x: 100 - NOTE_SPREAD, y: 450 });
    const held = view([{ kind: "note", y: 450, x: 100, holder: "you" }], 501, {
      fingers: [{ id: 0, x: 90, y: 450, loot: 1 }],
    });
    expect(noteBot.pick(held, rng, 3)).toEqual({ type: "down", id: 1, x: 110, y: 450 });
  });

  it("lets go and starts over when its finger did not catch the piece", () => {
    const rng = makeRng(3);
    const bot = armed();
    bot.pick(view([{ y: 450 }], 500), rng, 3);
    const missed = view([{ y: 450, holder: "rival" }], 501, {
      fingers: [{ id: 0, x: 180, y: 450, loot: null }],
    });
    expect(bot.pick(missed, rng, 3)).toEqual({ type: "up", id: 0 });
    expect(bot.pick(view([{ y: 450 }], 502), rng, 3)).toBeNull();
    // after the retarget delay it tries again
    expect(bot.pick(view([{ y: 450 }], 502 + CASH_LEVELS[3].retarget), rng, 3)).toMatchObject({
      type: "down",
      id: 0,
    });
  });

  it("lets go when a note never got its second finger", () => {
    const rng = makeRng(3);
    const bot = armed();
    bot.pick(view([{ kind: "note", y: 450 }], 500), rng, 3);
    const stuck = view([{ kind: "note", y: 450, holder: "you" }], 501, {
      fingers: [
        { id: 0, x: 170, y: 450, loot: 1 },
        { id: 1, x: 190, y: 450, loot: null },
      ],
    });
    expect(bot.pick(stuck, rng, 3)).toEqual({ type: "up", id: 0 });
  });

  it("releases stray fingers before it picks a new piece", () => {
    const rng = makeRng(4);
    const bot = armed();
    const stray = view([{ y: 450 }], 500, { fingers: [{ id: 1, x: 10, y: 400, loot: null }] });
    expect(bot.pick(stray, rng, 3)).toEqual({ type: "up", id: 1 });
  });

  it("carries a lifted piece toward the middle of its safe at its finger speed", () => {
    const rng = makeRng(5);
    for (const level of BOT_LEVELS) {
      const bot = armed(level);
      bot.pick(view([{ y: 450, x: 60 }], 500), rng, level);
      const carrying = view([{ y: 450, x: 60, holder: "you", lifted: true }], 501, {
        fingers: [{ id: 0, x: 60, y: 450, loot: 1 }],
      });
      const action = bot.pick(carrying, rng, level) as CashAction;
      expect(action.type).toBe("move");
      if (action.type !== "move") return;
      const length = Math.hypot(action.x - 60, action.y - 450);
      expect(length).toBeCloseTo(CASH_LEVELS[level].speed / STEPS_PER_SECOND, 5);
      expect(action.x).toBeGreaterThan(60);
      expect(action.y).toBeGreaterThan(450);
    }
  });

  it("moves each finger of a note in turn, toward its own side of the safe", () => {
    const rng = makeRng(6);
    const bot = armed();
    bot.pick(view([{ kind: "note", y: 450, x: 180 }], 500), rng, 2);
    const lifted = (a: [number, number], b: [number, number]) =>
      view([{ kind: "note", y: 450, x: 180, holder: "you", lifted: true }], 502, {
        fingers: [
          { id: 0, x: a[0], y: a[1], loot: 1 },
          { id: 1, x: b[0], y: b[1], loot: 1 },
        ],
      });
    const one = bot.pick(lifted([170, 450], [190, 450]), rng, 2);
    const two = bot.pick(lifted([170, 450], [190, 450]), rng, 2);
    expect(one).toMatchObject({ type: "move", id: 0 });
    expect(two).toMatchObject({ type: "move", id: 1 });
    // a finger already at its mark waits for the piece to arrive
    const at = bot.pick(
      lifted([GOAL.x - NOTE_SPREAD, GOAL.y], [GOAL.x + NOTE_SPREAD, GOAL.y]),
      rng,
      2,
    );
    expect(at).toBeNull();
  });

  it("lifts its fingers once the piece is banked or taken away", () => {
    const rng = makeRng(7);
    const bot = armed();
    bot.pick(view([{ y: 450 }], 500), rng, 3);
    const gone = view([], 520, { fingers: [{ id: 0, x: 180, y: 600, loot: null }] });
    expect(bot.pick(gone, rng, 3)).toEqual({ type: "up", id: 0 });
    expect(bot.pick(view([], 521), rng, 3)).toBeNull();
  });

  it("clears its plan on reset", () => {
    const rng = makeRng(8);
    const bot = createCashBot();
    bot.pick(view([{ y: 450 }], 500), rng, 3);
    bot.reset?.();
    expect(bot.pick(view([{ y: 450 }], 0), rng, 3)).toBeNull();
  });
});

describe("105 cash grab: bot legality and play", () => {
  it.each(BOT_LEVELS)("level %i only submits inputs the rules accept, and banks loot", (level) => {
    const { state, accepted, kinds } = solo(level, 10 + level);
    expect(accepted).toBeGreaterThan(50);
    expect([...kinds].sort()).toEqual(["down", "move", "up"]);
    expect(state.banks.p1).toBeGreaterThan(0);
    expect(state.banks.p2).toBe(0);
  });

  it.each(BOT_LEVELS)("level %i moves a finger no faster than its speed", (level) => {
    const { longest } = solo(level, 20 + level);
    // a note's fingers move in turn, so one input can carry two steps of travel
    expect(longest).toBeLessThanOrEqual((CASH_LEVELS[level].speed / STEPS_PER_SECOND) * 2 + 1e-6);
    expect(longest).toBeLessThan(GRIP_SPEED / STEPS_PER_SECOND);
  });

  it("banks more at higher levels", () => {
    const total = (level: BotLevel) => {
      let sum = 0;
      for (let seed = 1; seed <= 8; seed += 1) sum += solo(level, seed).state.banks.p1;
      return sum;
    };
    expect(total(1)).toBeLessThan(total(2));
    expect(total(2)).toBeLessThanOrEqual(total(3));
  });

  it.each(
    BOT_LEVELS,
  )("level %i plays the seat 2 slot of a real match without a refused input", (level) => {
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.log().filter((e) => e.bot).length).toBeGreaterThan(100);
  });

  it("is deterministic for the same seeds", () => {
    for (const level of BOT_LEVELS) {
      expect(solo(level, 31).state).toEqual(solo(level, 31).state);
    }
  });

  it("keeps its finger off the table's far side: every landing is in its own half", () => {
    const bot = createCashBot();
    const rng = makeRng(9);
    const state = { ...table(piece(1, "coin", 50, 330)), tick: 0 };
    let current = state;
    for (let i = 0; i < 300; i += 1) {
      const action = bot.pick(core.view(current, "p2"), rng, 3);
      if (action?.type === "down") expect(action.y).toBeGreaterThan(HALF);
      if (action) current = core.apply(current, "p2", action, { rng });
      current = core.step?.(current, { rng }) ?? current;
    }
    expect(HEIGHT).toBe(640);
  });
});
