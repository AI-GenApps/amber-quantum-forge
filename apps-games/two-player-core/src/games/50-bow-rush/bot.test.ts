import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { aimX, BOW_LEVELS, BOW_REACTION, chooseRow, createBowBot } from "./bot";
import { LANE_WIDTH, LOAD_STEPS } from "./constants";
import { fresh, makeRng, patchLane, play, wait } from "./helpers.testkit";
import { core } from "./index";
import type { BowState, BowView, Disc } from "./types";

const disc = (row: number, x: number, alive = true): Disc => ({
  row,
  x,
  dir: 1,
  alive,
  respawnAt: 0,
  spawns: 0,
});

const viewWith = (discs: Disc[], bowX = 195): BowView => ({
  ...core.view(fresh(), "p1"),
  discs,
  bowX,
});

interface Run {
  readonly state: BowState;
  readonly shots: number;
  readonly hits: number;
  readonly maxMove: number;
  readonly drawTimes: number[];
  readonly firstAction: number | null;
}

/** One bot alone in a lane for `steps`, every action checked against the rules. */
const solo = (level: BotLevel, seed: number, steps: number): Run => {
  let state = fresh(seed, { targetGoal: 10_000 });
  const bot = createBowBot();
  const rng = makeRng(seed + 1000);
  let maxMove = 0;
  let firstAction: number | null = null;
  const drawTimes: number[] = [];
  let drawBegan = 0;
  for (let i = 0; i < steps; i += 1) {
    const view = core.view(state, "p1");
    const action = bot.pick(view, rng, level);
    if (action) {
      firstAction ??= state.tick;
      if (!core.isLegal(state, "p1", action)) throw new Error(`illegal ${JSON.stringify(action)}`);
      if (action.type === "draw") {
        if (!view.drawing) drawBegan = state.tick;
        maxMove = Math.max(maxMove, Math.abs(action.x - view.bowX));
      }
      if (action.type === "release") drawTimes.push(state.tick - drawBegan);
      state = play(state, "p1", action);
    }
    state = wait(state, 1);
  }
  const lane = state.lanes.p1;
  return { state, shots: lane.shots, hits: lane.hits, maxMove, drawTimes, firstAction };
};

describe("50 bow rush bot: choosing a disc", () => {
  const discs = [disc(0, 100), disc(1, 300), disc(2, 190)];

  it("easy takes the nearest disc and never goes for gold on purpose", () => {
    expect(chooseRow(viewWith(discs, 290), BOW_LEVELS[1])).toBe(1);
    expect(chooseRow(viewWith(discs, 195), BOW_LEVELS[1])).toBe(2);
    expect(
      chooseRow(viewWith([disc(0, 100), disc(1, 300), disc(2, 190)], 100), BOW_LEVELS[1]),
    ).toBe(0);
  });

  it("medium takes gold within reach, else the nearest", () => {
    expect(chooseRow(viewWith(discs, 100), BOW_LEVELS[2])).toBe(2);
    expect(chooseRow(viewWith([disc(0, 20), disc(1, 300), disc(2, 380)], 20), BOW_LEVELS[2])).toBe(
      0,
    );
  });

  it("hard always takes gold when it is up, else the nearest", () => {
    expect(chooseRow(viewWith([disc(0, 20), disc(1, 300), disc(2, 380)], 20), BOW_LEVELS[3])).toBe(
      2,
    );
    expect(
      chooseRow(viewWith([disc(0, 20), disc(1, 300), disc(2, 380, false)], 20), BOW_LEVELS[3]),
    ).toBe(0);
  });

  it("picks nothing when every disc is down", () => {
    const down = [disc(0, 1, false), disc(1, 2, false), disc(2, 3, false)];
    expect(chooseRow(viewWith(down), BOW_LEVELS[3])).toBeNull();
  });
});

describe("50 bow rush bot: aiming", () => {
  it("leads a drifting disc and clamps the aim to the lane", () => {
    const view = viewWith([disc(0, 100), disc(1, 300), disc(2, 190)], 100);
    const plan = { row: 0, speedFactor: 1, offset: 0 };
    const x = aimX(view, plan, BOW_LEVELS[3]);
    // 18 steps of draw plus 8 of flight, drifting one point a step
    expect(x).toBeCloseTo(126, 0);
    const edge = aimX(
      viewWith([disc(0, 200)]),
      { row: 0, speedFactor: 1, offset: 900 },
      BOW_LEVELS[3],
    );
    expect(edge).toBe(LANE_WIDTH);
    expect(aimX(view, { row: 0, speedFactor: 1, offset: -900 }, BOW_LEVELS[3])).toBe(0);
  });

  it("returns null for a downed disc and waits for the bow to arrive when it is far away", () => {
    const down = viewWith([disc(0, 100, false), disc(1, 300), disc(2, 190)]);
    expect(aimX(down, { row: 0, speedFactor: 1, offset: 0 }, BOW_LEVELS[1])).toBeNull();
    expect(aimX(down, { row: 9, speedFactor: 1, offset: 0 }, BOW_LEVELS[1])).toBeNull();
  });
});

describe("50 bow rush bot: legality and the draw rule", () => {
  it.each(BOT_LEVELS)("only plays legal actions at level %s, with the full draw time", (level) => {
    const run = solo(level, 3, 3600);
    expect(run.shots).toBeGreaterThan(15);
    expect(run.drawTimes.length).toBe(run.shots);
    for (const time of run.drawTimes) expect(time).toBeGreaterThanOrEqual(LOAD_STEPS);
    // every release fired an arrow: no fizzle ever
    expect(run.state.lanes.p1.lockUntil).toBe(0);
  });

  it.each(BOT_LEVELS)("moves the bow no faster than its level at level %s", (level) => {
    const run = solo(level, 4, 1800);
    expect(run.maxMove).toBeLessThanOrEqual(BOW_LEVELS[level].moveSpeed / 60 + 1e-9);
  });

  it.each(
    BOT_LEVELS,
  )("waits at least the reaction floor before its first action at level %s", (level) => {
    const run = solo(level, 5, 400);
    expect(run.firstAction).toBeGreaterThanOrEqual(8);
    expect(BOW_REACTION[level].meanTicks).toBeGreaterThanOrEqual(8);
  });

  it("does nothing once the round is won or while the lane is empty", () => {
    const bot = createBowBot();
    const rng = makeRng(1);
    const won = { ...core.view(fresh(), "p1"), winner: "p2" as const };
    expect(bot.pick(won, rng, 2)).toBeNull();
    const empty = viewWith([disc(0, 1, false), disc(1, 2, false), disc(2, 3, false)]);
    for (let i = 0; i < 100; i += 1) expect(bot.pick({ ...empty, tick: i }, rng, 3)).toBeNull();
  });

  it("starts the next shot afterwards, and reset clears its plan", () => {
    const bot = createBowBot();
    let state = fresh(8);
    const rng = makeRng(2);
    let drew = false;
    for (let i = 0; i < 200 && !drew; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action) {
        drew = action.type === "draw";
        state = play(state, "p1", action);
      }
      state = wait(state, 1);
    }
    expect(drew).toBe(true);
    bot.reset?.();
    state = patchLane(state, "p1", { drawStart: null });
    expect(bot.pick(core.view(state, "p1"), rng, 3)).toBeNull();
  });
});

describe("50 bow rush bot: strength by level", () => {
  const rates = (level: BotLevel) => {
    let shots = 0;
    let hits = 0;
    let targets = 0;
    const seeds = [11, 12, 13, 14, 15, 16];
    for (const seed of seeds) {
      const run = solo(level, seed, 3600);
      shots += run.shots;
      hits += run.hits;
      targets += run.state.lanes.p1.targets;
    }
    return { rate: hits / shots, targets: targets / seeds.length };
  };

  it("hits about 35%, 60% and 78% of its shots at levels 1, 2 and 3", () => {
    const easy = rates(1);
    const medium = rates(2);
    const hard = rates(3);
    expect(easy.rate).toBeGreaterThan(0.25);
    expect(easy.rate).toBeLessThan(0.5);
    expect(medium.rate).toBeGreaterThan(0.48);
    expect(medium.rate).toBeLessThan(0.72);
    expect(hard.rate).toBeGreaterThan(0.68);
    expect(hard.rate).toBeLessThan(0.9);
    expect(hard.targets).toBeGreaterThan(medium.targets);
    expect(medium.targets).toBeGreaterThan(easy.targets);
  });
});

describe("50 bow rush bot: through the runner", () => {
  it.each(BOT_LEVELS)("plays a bot match at level %s without an illegal action", (level) => {
    const runner = createMatchRunner({ core, seed: 21, mode: "bot", level, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 40_000) {
      steps += 1;
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
    expect(runner.submit("p2", { type: "draw", x: 4 })).toBe(false);
  });
});
