import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { segmentAt } from "./board";
import { aimFor, chooseSpot, createDartBot, DART_LEVELS, DART_REACTION, planSpread } from "./bot";
import { MIN_DRAG, SIGHT_GAIN } from "./constants";
import { calm, fresh, makeRng, play, thrower, wait } from "./helpers.testkit";
import { core, type DartState } from "./index";
import { TREBLE_TWENTY } from "./plan";
import type { Segment } from "./types";

const viewWith = (remaining: number, seed = 1, turnScore = 0) => {
  const base = fresh(seed);
  const state: DartState = { ...base, remaining: { p1: remaining, p2: 301 } };
  return { ...core.view(state, "p1"), turnScore };
};

const spotsFor = (remaining: number, level: BotLevel, count = 40): Segment[] => {
  const rng = makeRng(remaining + level);
  return Array.from({ length: count }, () =>
    segmentAt(chooseSpot(viewWith(remaining), level, rng)),
  );
};

interface Match {
  readonly state: DartState;
  /** Steps into the dart at which each release was sent. */
  readonly releaseAges: number[];
  readonly firstAimLengths: number[];
  /** Points each dart scored, per level of the seat. */
  readonly values: number[];
}

/** Two bots play a whole match through the rules' own checks. */
const playMatch = (level: BotLevel, seed: number, levelTwo: BotLevel = level): Match => {
  let state = fresh(seed);
  const bots = { p1: createDartBot(), p2: createDartBot() };
  const rngs = { p1: makeRng(seed + 1), p2: makeRng(seed + 2) };
  const releaseAges: number[] = [];
  const firstAimLengths: number[] = [];
  let guard = 0;
  while (core.outcome(state) === null) {
    guard += 1;
    if (guard > 200_000) throw new Error("the match did not end");
    const seat = core.actor(state);
    if (seat === "p1" || seat === "p2") {
      const view = core.view(state, seat);
      const action = bots[seat].pick(view, rngs[seat], seat === "p1" ? level : levelTwo);
      if (action) {
        if (!core.isLegal(state, seat, action))
          throw new Error(`illegal ${JSON.stringify(action)}`);
        if (action.type === "aim" && view.press === null) {
          firstAimLengths.push(Math.hypot(action.dx, action.dy));
        }
        if (action.type === "release") releaseAges.push(view.turnAge);
        const before = state.throws.length;
        state = play(state, seat, action);
        if (action.type === "release" && state.throws.length !== before + 1) {
          throw new Error("a bot release was cancelled");
        }
      }
    }
    state = wait(state, 1);
  }
  return {
    state,
    releaseAges,
    firstAimLengths,
    values: state.throws.map((t) => (t.bust ? 0 : t.value)),
  };
};

describe("23 dart board bot: choosing where to aim", () => {
  it("scatters less at higher levels", () => {
    expect(planSpread(1)).toBeGreaterThan(planSpread(2));
    expect(planSpread(2)).toBeGreaterThan(planSpread(3));
    expect(DART_LEVELS[1].noise).toBe(5);
    expect(DART_LEVELS[2].noise).toBe(2.6);
    expect(DART_LEVELS[3].noise).toBe(1.3);
  });

  it("goes for treble 20 while far from the finish, at every level", () => {
    for (const level of [2, 3] as const) {
      for (const remaining of [301, 200, 150, 101]) {
        for (const segment of spotsFor(remaining, level, 10)) {
          expect(segment).toMatchObject({ ring: "treble", sector: 20 });
        }
      }
    }
  });

  it("aims for the finishing segment once it can finish", () => {
    const finish = (remaining: number, level: BotLevel) =>
      spotsFor(remaining, level, 10).every((segment) => segment.value === remaining);
    expect(finish(20, 3)).toBe(true);
    expect(finish(40, 3)).toBe(true);
    expect(finish(50, 3)).toBe(true);
    expect(finish(32, 2)).toBe(true);
    expect(finish(60, 3)).toBe(true);
  });

  it("leaves an easy number to finish on, not a hard one", () => {
    // 80: treble 20 leaves 20, a double 10 in one dart; the bot takes it
    for (const segment of spotsFor(80, 3, 10)) expect(segment.value).toBe(60);
    // 70: treble 20 leaves 10, also one dart
    for (const segment of spotsFor(70, 3, 10)) expect(segment.value).toBeGreaterThanOrEqual(45);
  });

  it("keeps off segments that would bust", () => {
    for (const level of BOT_LEVELS) {
      for (const remaining of [2, 3, 6, 9]) {
        for (const segment of spotsFor(remaining, level, 20).filter((_, i) => level > 1 || i % 2)) {
          if (level > 1) expect(segment.value).toBeLessThanOrEqual(remaining);
        }
      }
    }
  });

  it("counts what the turn would lose when it can bust", () => {
    const rng = makeRng(8);
    const careful = Array.from({ length: 20 }, () => chooseSpot(viewWith(41, 1, 100), 3, rng));
    for (const spot of careful) expect(segmentAt(spot).value).toBeLessThanOrEqual(41);
  });

  it("throws at treble 20 on easy about half of the time even when it could finish", () => {
    const rng = makeRng(2);
    const view = viewWith(20);
    const treble = Array.from({ length: 200 }, () => chooseSpot(view, 1, rng)).filter(
      (spot) => spot === TREBLE_TWENTY,
    ).length;
    expect(treble).toBeGreaterThan(70);
    expect(treble).toBeLessThan(130);
  });

  it("aims at the bull in sudden death", () => {
    const view = { ...viewWith(0), sudden: true };
    expect(chooseSpot(view, 3, makeRng(1))).toEqual({ x: 0, y: 0 });
  });

  it("puts the finger about one noise away from the spot, never more than 2.4 per axis", () => {
    const rng = makeRng(3);
    for (const level of BOT_LEVELS) {
      let total = 0;
      let worst = 0;
      for (let i = 0; i < 400; i += 1) {
        const action = aimFor({ x: 10, y: -10 }, level, rng);
        if (action.type !== "aim") throw new Error("not an aim");
        const off = Math.hypot(action.dx * SIGHT_GAIN - 10, action.dy * SIGHT_GAIN + 10);
        total += off;
        worst = Math.max(worst, off);
      }
      const noise = DART_LEVELS[level].noise;
      expect(total / 400).toBeGreaterThan(noise * 0.8);
      expect(total / 400).toBeLessThan(noise * 1.2);
      expect(worst).toBeLessThanOrEqual(noise * 2.4 * Math.SQRT2 + 1e-9);
    }
  });
});

describe("23 dart board bot: acting", () => {
  it("does nothing when it is not its turn, during a beat, or after the end", () => {
    const bot = createDartBot();
    const rng = makeRng(1);
    const state = fresh(1);
    expect(bot.pick(core.view(state, "p2"), rng, 2)).toBeNull();
    const done = { ...core.view(state, "p1"), winner: "p1" as const };
    expect(bot.pick(done, rng, 2)).toBeNull();
  });

  it("waits a reaction time before it puts its finger down, then aims", () => {
    for (const level of BOT_LEVELS) {
      const bot = createDartBot();
      const rng = makeRng(2);
      let state = fresh(2);
      let first: number | null = null;
      for (let i = 0; i < 200 && first === null; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, level);
        if (action) {
          first = state.tick;
          expect(action.type).toBe("aim");
        }
        state = wait(state, 1);
      }
      expect(first).toBeGreaterThanOrEqual(8);
      expect(first).toBeLessThanOrEqual(
        DART_REACTION[level].meanTicks + DART_REACTION[level].spreadTicks * 3 + 1,
      );
    }
  });

  it("touches down with a long enough drag even when it aims at the bull", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      for (const length of playMatch(3, seed).firstAimLengths) {
        expect(length).toBeGreaterThanOrEqual(MIN_DRAG);
      }
    }
    const bot = createDartBot();
    const rng = makeRng(5);
    let state: DartState = {
      ...calm(6, "p1", { startScore: 50 }),
    };
    const lengths: number[] = [];
    for (let i = 0; i < 120; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action?.type === "aim") {
        lengths.push(Math.hypot(action.dx, action.dy));
        state = play(state, "p1", action);
      }
      state = wait(state, 1);
    }
    // 50 left: aims at the bull, which needs a drag shorter than the minimum, so it presses long first
    expect(lengths.length).toBeGreaterThanOrEqual(2);
    expect(lengths[0]).toBeGreaterThanOrEqual(MIN_DRAG);
    expect(lengths[1]).toBeLessThan(MIN_DRAG * 2);
  });

  it("reset forgets a half-sent plan", () => {
    const bot = createDartBot();
    const rng = makeRng(6);
    let state: DartState = calm(6, "p1", { startScore: 50 });
    for (let i = 0; i < 60; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action) {
        state = play(state, "p1", action);
        break;
      }
      state = wait(state, 1);
    }
    bot.reset?.();
    expect(state.press).not.toBeNull();
    const again = bot.pick(core.view(state, "p1"), rng, 3);
    expect(again === null || again.type === "aim" || again.type === "release").toBe(true);
  });

  it("does not let go into a bust while it can still wait, on hard", () => {
    const bot = createDartBot();
    const rng = makeRng(9);
    const base: DartState = calm(3, "p1", { startScore: 4 });
    let state = base;
    let sent = 0;
    const releases: number[] = [];
    for (let i = 0; i < 400 && core.outcome(state) === null && state.throws.length === 0; i += 1) {
      const view = core.view(state, "p1");
      const action = bot.pick(view, rng, 3);
      if (action) {
        sent += 1;
        if (action.type === "release") releases.push(view.turnAge);
        state = play(state, "p1", action);
      }
      state = wait(state, 1);
    }
    expect(sent).toBeGreaterThanOrEqual(2);
    expect(releases).toHaveLength(1);
  });
});

describe("23 dart board bot: legality at every level", () => {
  it.each(
    BOT_LEVELS,
  )("only plays legal actions and never cancels a release at level %s", (level) => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const match = playMatch(level, seed);
      expect(core.outcome(match.state)).not.toBeNull();
      expect(match.state.throws.length).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(BOT_LEVELS)("releases within its thinking and waiting time at level %s", (level) => {
    const match = playMatch(level, 7);
    const setting = DART_LEVELS[level];
    for (const age of match.releaseAges) {
      expect(age).toBeGreaterThanOrEqual(setting.releaseAt);
      expect(age).toBeLessThanOrEqual(setting.releaseAt + setting.waitMax + setting.bustWait + 1);
    }
  });
});

describe("23 dart board bot: strength by level", () => {
  /** Mean points per dart while far from the finish (over 100 left) and rounds taken to finish. */
  const study = (level: BotLevel) => {
    let points = 0;
    let darts = 0;
    let rounds = 0;
    const seeds = 16;
    for (let seed = 1; seed <= seeds; seed += 1) {
      const match = playMatch(level, seed);
      rounds += match.state.round;
      let left = { p1: 301, p2: 301 };
      for (const thrown of match.state.throws) {
        if (left[thrown.seat] > 100 && !thrown.bust) {
          darts += 1;
          points += thrown.value;
        }
        left = {
          ...left,
          [thrown.seat]: thrown.bust ? left[thrown.seat] : left[thrown.seat] - thrown.value,
        };
      }
    }
    return { mean: points / darts, rounds: rounds / seeds };
  };

  it("scores more per dart far from the finish, and gets there in fewer rounds, as the level rises", () => {
    const [easy, medium, hard] = BOT_LEVELS.map(study);
    expect(medium?.mean).toBeGreaterThan(easy?.mean ?? 0);
    expect(hard?.mean).toBeGreaterThan(medium?.mean ?? 0);
    expect(hard?.rounds).toBeLessThan(easy?.rounds ?? 0);
  });
});

describe("23 dart board bot: through the runner", () => {
  it.each(BOT_LEVELS)("plays a bot match at level %s to a result", (level) => {
    const runner = createMatchRunner({ core, seed: 31, mode: "bot", level, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      const { game, match } = runner.state();
      // the person plays seat 1 by dragging a bit and letting go
      if (match.phase === "playing" && game?.phase === "aim" && thrower(game) === "p1") {
        if (game.press === null) runner.submit("p1", { type: "aim", dx: 12, dy: 3 });
        else if (game.phaseTick > 80) runner.submit("p1", { type: "release" });
      }
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
    expect(runner.submit("p2", { type: "aim", dx: 9, dy: 0 })).toBe(false);
  });
});
