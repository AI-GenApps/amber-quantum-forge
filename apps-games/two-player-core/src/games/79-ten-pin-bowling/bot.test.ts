import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import {
  BOWL_BLUR,
  BOWL_LEVELS,
  BOWL_TOP,
  bowlingBot,
  chooseShot,
  createBowlingBot,
  rollFor,
} from "./bot";
import { HEAD_PIN_Y, PIN_COUNT, PLAY_HALF } from "./constants";
import {
  fresh,
  makeRng,
  play,
  rackWith,
  rolled,
  thrower,
  wait,
  withRolls,
} from "./helpers.testkit";
import { core } from "./index";
import { downPins, FULL_RACK, isRollSwipe, playRoll, rollParams } from "./lane";
import {
  actionOf,
  countStanding,
  neighbours,
  paramsOf,
  rankShots,
  SHOT_SETS,
  shotsFor,
  startFor,
  tryShot,
} from "./plan";
import { scoreCard, totalOf } from "./scoring";
import type { BowlState, BowlView } from "./types";

const rng = makeRng(1);

const viewOf = (state: BowlState = fresh(1), seat: "p1" | "p2" = "p1"): BowlView =>
  core.view(state, seat);

/** Two bots play a whole match through the rules' own checks. */
const playMatch = (level: BotLevel, seed: number, levelTwo: BotLevel = level) => {
  let state = fresh(seed);
  const bots = { p1: createBowlingBot(), p2: createBowlingBot() };
  const rngs = { p1: makeRng(seed + 1), p2: makeRng(seed + 2) };
  const rollAges: number[] = [];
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
        rollAges.push(view.aimAge);
        state = play(state, seat, action);
      }
    }
    state = wait(state, 1);
  }
  return { state, rollAges };
};

describe("79 ten pin bowling bot: the shots", () => {
  it("tries only straight shots on easy and hooks from medium up", () => {
    expect(SHOT_SETS[1].hooks).toEqual([0]);
    expect(SHOT_SETS[2].hooks.length).toBeGreaterThan(1);
    expect(SHOT_SETS[3].headings.length).toBeGreaterThan(SHOT_SETS[2].headings.length);
    for (const shot of rankShots(FULL_RACK, 1, rng)) expect(shot.hook).toBe(0);
    expect(rankShots(FULL_RACK, 2, rng).some((shot) => shot.hook !== 0)).toBe(true);
  });

  it("keeps every shot on the lane and aims over the pins that stand", () => {
    for (const level of BOT_LEVELS) {
      const shots = shotsFor(FULL_RACK, SHOT_SETS[level]);
      expect(shots.length).toBeGreaterThan(5);
      for (const shot of shots) expect(Math.abs(shot.x)).toBeLessThanOrEqual(PLAY_HALF);
    }
    expect(shotsFor([], SHOT_SETS[3])).toEqual([]);
    const lone = shotsFor(rackWith(6), SHOT_SETS[1]);
    expect(lone.length).toBeLessThan(shotsFor(FULL_RACK, SHOT_SETS[1]).length);
    for (const shot of lone) expect(shot.x).toBeLessThan(0);
  });

  it("starts the ball so that it crosses the head pin row where it aims", () => {
    for (const [aim, heading, hook] of [
      [0, 0, 0],
      [2, 4, 1],
      [-3, -4, -1],
    ] as const) {
      const x = startFor(aim, heading, hook);
      const at = x + Math.tan((heading * Math.PI) / 180) * HEAD_PIN_Y + hook * 6;
      expect(at).toBeCloseTo(aim, 9);
    }
  });

  it("turns a shot into a swipe the lane reads back as the same shot", () => {
    for (const level of BOT_LEVELS) {
      for (const shot of rankShots(FULL_RACK, level, rng).slice(0, 12)) {
        const action = actionOf(shot);
        expect(isRollSwipe(action)).toBe(true);
        const params = rollParams(action);
        expect(params.x).toBeCloseTo(shot.x, 9);
        expect(params.hook).toBeCloseTo(shot.hook, 9);
        expect(params.speed).toBeCloseTo(shot.speed, 6);
        expect(params.heading).toBeCloseTo(paramsOf(shot).heading, 9);
      }
    }
    // a slow ball still needs a swipe the lane accepts
    expect(isRollSwipe(actionOf({ x: 0, headingDeg: 0, hook: 0, speed: 60 }))).toBe(true);
    expect(actionOf({ x: 0, headingDeg: 0, hook: 0, speed: 400 }).speed).toBeLessThanOrEqual(1600);
  });

  it("scores a shot by the pins it knocks down, plus a bonus for clearing the rack", () => {
    const best = rankShots(FULL_RACK, 3, rng)[0];
    expect(best?.pins).toBe(PIN_COUNT);
    expect(best?.score).toBe(PIN_COUNT + 2.5);
    const miss = tryShot(FULL_RACK, { x: -14.9, headingDeg: 0, hook: 0, speed: 100 }, rng);
    expect(miss.score).toBe(miss.pins);
    expect(miss.pins).toBeLessThan(PIN_COUNT);
    const lone = tryShot(rackWith(0), { x: 0, headingDeg: 0, hook: 0, speed: 100 }, rng);
    expect(lone).toMatchObject({ pins: 1, score: 3.5 });
  });

  it("ranks best first, remembers the ranking and finds a shot for a single pin leave", () => {
    const first = rankShots(FULL_RACK, 2, rng);
    for (let i = 1; i < first.length; i += 1) {
      expect(first[i - 1]?.score).toBeGreaterThanOrEqual(first[i]?.score ?? 0);
    }
    expect(rankShots(FULL_RACK, 2, makeRng(5))).toBe(first);
    for (const slot of [0, 3, 6, 9]) {
      expect(rankShots(rackWith(slot), 3, rng)[0]?.pins).toBe(1);
    }
    expect(rankShots(rackWith(), 3, rng)).toEqual([]);
  });

  it("refines the best hard shots by small changes", () => {
    const best = rankShots(FULL_RACK, 3, rng)[0];
    if (!best) throw new Error("no shot");
    const around = neighbours(best);
    expect(around.length).toBeGreaterThan(4);
    for (const shot of around) {
      expect(Math.abs(shot.x - best.x)).toBeLessThanOrEqual(0.8 + 1e-9);
      expect(Math.abs(shot.x)).toBeLessThanOrEqual(PLAY_HALF);
    }
    expect(
      neighbours({ x: PLAY_HALF, headingDeg: 0, hook: 0, speed: 100 }).every(
        (s) => s.x <= PLAY_HALF,
      ),
    ).toBe(true);
    expect(countStanding(rackWith(1, 2, 3))).toBe(3);
  });
});

describe("79 ten pin bowling bot: choosing and missing", () => {
  it("chooses among the ten best shots of its level", () => {
    for (const level of BOT_LEVELS) {
      const best = rankShots(FULL_RACK, level, rng).slice(0, BOWL_TOP);
      for (let seed = 1; seed <= 30; seed += 1) {
        expect(best).toContainEqual(chooseShot(viewOf(), level, makeRng(seed)));
      }
    }
    // hard and medium take the best one; easy sometimes strays from it
    const top = rankShots(FULL_RACK, 1, rng)[0];
    const strays = Array.from({ length: 80 }, (_, seed) =>
      chooseShot(viewOf(), 1, makeRng(seed)),
    ).filter((shot) => shot !== top).length;
    expect(strays).toBeGreaterThan(8);
    expect(BOWL_BLUR[1].random).toBe(0.25);
    // among equally good shots the hard bot takes the one that starts nearest the middle
    const strikes = rankShots(FULL_RACK, 3, rng).filter((shot) => shot.pins === PIN_COUNT);
    const middle = Math.min(...strikes.map((shot) => Math.abs(shot.x)));
    expect(Math.abs(chooseShot(viewOf(), 3, makeRng(1)).x)).toBeLessThanOrEqual(middle + 1.5);
  });

  it("misses its shot by about the level's heading and start error, never by more than three times", () => {
    const shot = { x: 1, headingDeg: 2, hook: 0.5, speed: 110 };
    for (const level of BOT_LEVELS) {
      const { headingError, startError } = BOWL_LEVELS[level];
      let heading = 0;
      let start = 0;
      let worst = 0;
      const count = 400;
      const generator = makeRng(level);
      for (let i = 0; i < count; i += 1) {
        const action = rollFor(shot, level, generator);
        const params = rollParams({ ...action, x: action.x });
        heading += Math.abs((params.heading * 180) / Math.PI - 2);
        start += Math.abs(action.x - 1);
        worst = Math.max(worst, Math.abs(action.x - 1) / startError);
      }
      expect(heading / count).toBeGreaterThan(headingError * 0.55);
      expect(heading / count).toBeLessThan(headingError * 1.1);
      expect(start / count).toBeGreaterThan(startError * 0.55);
      expect(start / count).toBeLessThan(startError * 1.1);
      expect(worst).toBeLessThanOrEqual(3 + 1e-9);
    }
  });
});

describe("79 ten pin bowling bot: acting", () => {
  it("does nothing when it is not its turn, while the ball runs, or after the end", () => {
    const bot = createBowlingBot();
    expect(bot.pick(viewOf(fresh(1), "p2"), rng, 2)).toBeNull();
    const rolling = play(fresh(1), "p1", {
      type: "roll",
      x: 0,
      dx: 0,
      dy: -120,
      curve: 0,
      speed: 900,
    });
    expect(bot.pick(core.view(rolling, "p1"), rng, 3)).toBeNull();
    expect(bot.pick({ ...viewOf(), winner: "p1" }, rng, 3)).toBeNull();
  });

  it("waits its thinking time, then rolls the same planned swipe until the roll starts", () => {
    for (const level of BOT_LEVELS) {
      const bot = createBowlingBot();
      let state = fresh(2);
      let first: ReturnType<typeof bot.pick> = null;
      let at = -1;
      for (let i = 0; i < 200 && first === null; i += 1) {
        first = bot.pick(core.view(state, "p1"), makeRng(2), level);
        at = state.stageTick;
        if (first === null) state = wait(state, 1);
      }
      expect(first?.type).toBe("roll");
      expect(at).toBe(BOWL_LEVELS[level].think);
      expect(bot.pick(core.view(wait(state, 3), "p1"), makeRng(9), level)).toBe(first);
    }
  });

  it("plans a new roll for each roll and forgets its plan on reset", () => {
    const bot = createBowlingBot();
    const state = wait(fresh(3), 80);
    const one = bot.pick(core.view(state, "p1"), makeRng(1), 3);
    const next = wait(
      rolled(state, { type: "roll", x: -9, dx: 0, dy: -120, curve: 0, speed: 500 }),
      80,
    );
    const two = bot.pick(core.view(next, thrower(next)), makeRng(1), 3);
    expect(two).not.toBe(one);
    bot.reset?.();
    expect(bot.pick(core.view(state, "p1"), makeRng(1), 3)).toEqual(one);
  });

  it("has a shared instance for a bot match", () => {
    expect(core.bot).toBe(bowlingBot);
  });

  it("aims at the pins that stand: a lone pin leave is cleared by a hard bot most of the time", () => {
    const leave = rackWith(0);
    let cleared = 0;
    const tries = 24;
    for (let seed = 1; seed <= tries; seed += 1) {
      const state = withRolls(fresh(seed), { p1: [9] }, "p1", leave);
      const bot = createBowlingBot();
      const view = core.view(wait(state, 40), "p1");
      const action = bot.pick(view, makeRng(seed), 3);
      if (!action) throw new Error("the bot did not roll");
      const params = rollParams(action);
      if (downPins(playRoll(leave, params, rng).sim).length === 1) cleared += 1;
    }
    expect(cleared).toBeGreaterThanOrEqual(tries * 0.7);
  });
});

describe("79 ten pin bowling bot: legality at every level", () => {
  it.each(BOT_LEVELS)("only plays legal rolls and finishes a match at level %s", (level) => {
    for (const seed of [1, 2, 3]) {
      const match = playMatch(level, seed);
      expect(core.outcome(match.state)).not.toBeNull();
      expect(match.state.rolls.p1.length).toBeGreaterThanOrEqual(4);
      expect(match.state.rolls.p2.length).toBeGreaterThanOrEqual(4);
      for (const age of match.rollAges) expect(age).toBe(BOWL_LEVELS[level].think);
    }
  });

  it("rolls from every position the rules ask of it, including bonus rolls and the roll-off", () => {
    const strikes = [10, 10, 10, 10, 10, 10];
    const state = withRolls(
      fresh(4),
      { p1: [...strikes.slice(0, 4)], p2: [...strikes.slice(0, 4)] },
      "p1",
    );
    const bots = { p1: createBowlingBot(), p2: createBowlingBot() };
    let next: BowlState = state;
    let rolls = 0;
    while (core.outcome(next) === null && rolls < 80) {
      const seat = thrower(next);
      const action = bots[seat].pick(core.view(wait(next, 80), seat), makeRng(rolls), 3);
      if (!action) throw new Error("no roll");
      next = rolled(next, action);
      rolls += 1;
    }
    expect(core.outcome(next)).not.toBeNull();
  });
});

describe("79 ten pin bowling bot: strength by level", () => {
  const study = (level: BotLevel) => {
    let total = 0;
    let seats = 0;
    for (let seed = 1; seed <= 10; seed += 1) {
      const { state } = playMatch(level, seed);
      for (const seat of ["p1", "p2"] as const) {
        total += totalOf(state.rolls[seat]);
        seats += 1;
        expect(scoreCard(state.rolls[seat])).toHaveLength(4);
      }
    }
    return total / seats;
  };

  it("scores more as the level rises", () => {
    const [easy, medium, hard] = BOT_LEVELS.map(study);
    expect(medium).toBeGreaterThan(easy ?? 0);
    expect(hard).toBeGreaterThan(medium ?? 0);
  });
});

describe("79 ten pin bowling bot: through the runner", () => {
  it.each(BOT_LEVELS)("plays a bot match at level %s to a result", (level) => {
    const runner = createMatchRunner({ core, seed: 31, mode: "bot", level, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      const { game, match } = runner.state();
      // the person plays seat 1 by sending a plain swipe
      if (
        match.phase === "playing" &&
        game?.stage === "aim" &&
        thrower(game) === "p1" &&
        game.stageTick > 30
      ) {
        runner.submit("p1", { type: "roll", x: 0, dx: 5, dy: -100, curve: 0.2, speed: 800 });
      }
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
    expect(runner.submit("p2", { type: "roll", x: 0, dx: 0, dy: -100, curve: 0, speed: 800 })).toBe(
      false,
    );
  });
});
