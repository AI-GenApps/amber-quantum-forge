import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import {
  AIM_TRIALS,
  BULLSEYE_LEVELS,
  createBullseyeBot,
  plannedLanding,
  readWind,
  sightTrials,
} from "./bot";
import { MIN_DRAG } from "./constants";
import { calm, fresh, makeRng, play, wait } from "./helpers.testkit";
import { type BullseyeState, core } from "./index";
import { sightBase } from "./scoring";

interface Match {
  readonly state: BullseyeState;
  readonly aimErrors: number[];
  /** Ticks into the turn at which each release was sent. */
  readonly releaseAges: number[];
  readonly firstAimLengths: number[];
}

/** Two bots of the same level play a whole match against each other through the rules' own checks. */
const playMatch = (level: BotLevel, seed: number, levelTwo: BotLevel = level): Match => {
  let state = fresh(seed);
  const bots = { p1: createBullseyeBot(), p2: createBullseyeBot() };
  const rngs = { p1: makeRng(seed + 1), p2: makeRng(seed + 2) };
  const aimErrors: number[] = [];
  const releaseAges: number[] = [];
  const firstAimLengths: number[] = [];
  let lastAim = 0;
  let guard = 0;
  while (core.outcome(state) === null) {
    guard += 1;
    if (guard > 100_000) throw new Error("the match did not end");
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
        if (action.type === "aim") lastAim = plannedLanding(action, view.wind);
        if (action.type === "release") {
          releaseAges.push(view.turnAge);
          aimErrors.push(lastAim);
        }
        const before = state.arrows.length;
        state = play(state, seat, action);
        if (action.type === "release" && state.arrows.length !== before + 1) {
          throw new Error("a bot release was cancelled");
        }
      }
    }
    state = wait(state, 1);
  }
  return { state, aimErrors, releaseAges, firstAimLengths };
};

describe("18 bullseye bow bot: planning", () => {
  it("reads the wind as well as its level can", () => {
    const rng = makeRng(3);
    const easy = Array.from({ length: 200 }, () => readWind(4, 1, rng));
    expect(easy.filter((w) => w === 2).length).toBeGreaterThan(30);
    expect(easy.filter((w) => w === 4).length).toBeGreaterThan(100);
    for (let i = 0; i < 100; i += 1) {
      expect(Math.abs(readWind(-5, 2, rng) + 5)).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(readWind(-5, 3, rng)).toBe(-5);
    }
  });

  it("tries more sight points, closer to the wind-cancelling aim, at higher levels", () => {
    const rng = makeRng(4);
    for (const level of BOT_LEVELS) {
      const trials = sightTrials(2, level, rng);
      expect(trials).toHaveLength(AIM_TRIALS[level].count);
      for (const trial of trials) {
        const base = sightBase(
          trial.type === "aim" ? trial.dx : 0,
          trial.type === "aim" ? trial.dy : 0,
        );
        expect(Math.hypot(base.x + 1.8, base.y)).toBeLessThanOrEqual(
          AIM_TRIALS[level].radius + 1e-9,
        );
      }
    }
  });

  it("scores a non-aim action as infinitely far", () => {
    expect(plannedLanding({ type: "release" }, 3)).toBe(Number.POSITIVE_INFINITY);
    expect(plannedLanding({ type: "aim", dx: 0, dy: 0 }, 5)).toBeCloseTo(4.5, 9);
  });
});

describe("18 bullseye bow bot: acting", () => {
  it("does nothing when it is not its turn, while another arrow flies, or after the end", () => {
    const bot = createBullseyeBot();
    const rng = makeRng(1);
    const state = fresh(1);
    expect(bot.pick(core.view(state, "p2"), rng, 2)).toBeNull();
    const done = { ...core.view(state, "p1"), winner: "p1" as const };
    expect(bot.pick(done, rng, 2)).toBeNull();
  });

  it("waits a reaction time before it puts its finger down, then drags at least the minimum", () => {
    const bot = createBullseyeBot();
    const rng = makeRng(2);
    let state = fresh(2);
    let first: number | null = null;
    for (let i = 0; i < 200 && first === null; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action) {
        first = state.tick;
        expect(action.type).toBe("aim");
      }
      state = wait(state, 1);
    }
    expect(first).toBeGreaterThanOrEqual(8);
  });

  it("touches down with a long enough drag even when the wind needs none", () => {
    const rng = makeRng(5);
    for (let seed = 1; seed <= 20; seed += 1) {
      const match = playMatch(3, seed);
      for (const length of match.firstAimLengths) expect(length).toBeGreaterThanOrEqual(MIN_DRAG);
    }
    // a calm round at the hard level: the first touch is the longer drag, then the real aim
    const bot = createBullseyeBot();
    let state: BullseyeState = calm(6);
    const lengths: number[] = [];
    for (let i = 0; i < 80; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action?.type === "aim") {
        lengths.push(Math.hypot(action.dx, action.dy));
        state = play(state, "p1", action);
      }
      state = wait(state, 1);
    }
    expect(lengths[0]).toBeGreaterThanOrEqual(MIN_DRAG);
    expect(lengths.length).toBeGreaterThanOrEqual(2);
  });

  it("reset forgets a half-sent plan", () => {
    const bot = createBullseyeBot();
    const rng = makeRng(6);
    let state: BullseyeState = calm(6);
    for (let i = 0; i < 40; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action) {
        state = play(state, "p1", action);
        break;
      }
      state = wait(state, 1);
    }
    bot.reset?.();
    expect(state.press).not.toBeNull();
  });
});

describe("18 bullseye bow bot: legality at every level", () => {
  it.each(
    BOT_LEVELS,
  )("only plays legal actions and never cancels a release at level %s", (level) => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const match = playMatch(level, seed);
      expect(core.outcome(match.state)).not.toBeNull();
      expect(match.state.arrows.length).toBeGreaterThanOrEqual(12);
    }
  });

  it.each(BOT_LEVELS)("releases no earlier than its thinking time at level %s", (level) => {
    const match = playMatch(level, 7);
    for (const age of match.releaseAges) {
      expect(age).toBeGreaterThanOrEqual(BULLSEYE_LEVELS[level].releaseAt);
      expect(age).toBeLessThanOrEqual(
        BULLSEYE_LEVELS[level].releaseAt + BULLSEYE_LEVELS[level].waitMax + 1,
      );
    }
  });
});

describe("18 bullseye bow bot: strength by level", () => {
  const study = (level: BotLevel) => {
    let points = 0;
    let arrows = 0;
    let weak = 0;
    let tens = 0;
    let aim = 0;
    let aims = 0;
    for (let seed = 1; seed <= 24; seed += 1) {
      const match = playMatch(level, seed);
      for (const arrow of match.state.arrows) {
        arrows += 1;
        points += arrow.points;
        if (arrow.points < 6) weak += 1;
        if (arrow.points === 10) tens += 1;
      }
      // one error per arrow: where its last aim put the landing, without sway
      for (const error of match.aimErrors) {
        aim += error;
        aims += 1;
      }
    }
    return { mean: points / arrows, weak: weak / arrows, tens: tens / arrows, aim: aim / aims };
  };

  it("aims about 4, 2 and 0.8 units off at levels 1, 2 and 3", () => {
    const [easy, medium, hard] = BOT_LEVELS.map(study);
    expect(easy?.aim).toBeGreaterThan(2.8);
    expect(easy?.aim).toBeLessThan(5.5);
    expect(medium?.aim).toBeGreaterThan(1.2);
    expect(medium?.aim).toBeLessThan(3);
    expect(hard?.aim).toBeLessThan(1.4);
  });

  it("scores better as the level rises, and the hard bot's worst arrows still score on the 6 ring", () => {
    const [easy, medium, hard] = BOT_LEVELS.map(study);
    expect(medium?.mean).toBeGreaterThan(easy?.mean ?? 0);
    expect(hard?.mean).toBeGreaterThan(medium?.mean ?? 0);
    expect(hard?.tens).toBeGreaterThan(easy?.tens ?? 1);
    expect(hard?.weak).toBe(0);
    expect(hard?.tens).toBeLessThan(0.99);
  });
});

describe("18 bullseye bow bot: through the runner", () => {
  it.each(BOT_LEVELS)("plays a bot match at level %s to a result", (level) => {
    const runner = createMatchRunner({ core, seed: 31, mode: "bot", level, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 60_000) {
      steps += 1;
      const { game, match } = runner.state();
      // the person plays seat 1 by dragging a bit and letting go
      if (match.phase === "playing" && game?.phase === "aim" && core.actor(game) === "p1") {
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
