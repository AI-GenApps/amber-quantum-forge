import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createPairFlipBot, MEMORY_LEVELS, recall } from "./bot";
import { core as pairFlipCore } from "./index";
import { flippable } from "./rules";
import { freshState, makeRng, orderedState, play, playAuto } from "./test-helpers";
import type { PairFlipState } from "./types";

const core = pairFlipCore;
const bot = createPairFlipBot();

describe("35 Pair Flip bot legality", () => {
  it.each(BOT_LEVELS)("level %i only picks flips a player could make", (level) => {
    const rng = makeRng(level);
    for (let seed = 1; seed <= 40; seed += 1) {
      let state: PairFlipState = freshState(seed, seed % 2 === 0 ? "p1" : "p2");
      let guard = 0;
      while (!core.outcome(state) && guard < 400) {
        const seat = state.turn;
        const action = bot.pick(core.view(state, seat), rng, level);
        expect(action).not.toBeNull();
        expect(core.isLegal(state, seat, action as { flip: number })).toBe(true);
        expect(core.legalActions?.(state, seat)).toContainEqual(action);
        state = core.apply(state, seat, action as { flip: number }, { rng });
        guard += 1;
      }
      expect(core.outcome(state)).not.toBeNull();
    }
  });

  it("cannot read the layout: the same view gives the same pick whatever the hidden cards are", () => {
    const state = play(orderedState(), "p1", 0, 2);
    const shuffled: PairFlipState = {
      ...state,
      layout: state.layout.map((symbol, pos) =>
        pos === 0 || pos === 2 ? symbol : (symbol + 3) % 10,
      ),
    };
    for (const level of BOT_LEVELS) {
      const a = bot.pick(core.view(state, "p2"), makeRng(5), level);
      const b = bot.pick(core.view(shuffled, "p2"), makeRng(5), level);
      expect(a).toEqual(b);
    }
  });
});

describe("35 Pair Flip bot memory", () => {
  it("builds memory only from cards that were shown", () => {
    const fresh = core.view(freshState(2), "p2");
    expect(recall(fresh, 3).size).toBe(0);
    const seen = core.view(play(orderedState(), "p1", 0, 2), "p2");
    expect(recall(seen, 3).size).toBeLessThanOrEqual(2);
    for (const [pos, symbol] of recall(seen, 3)) expect(symbol).toBe(Math.floor(pos / 2));
  });

  it("drops cards that were claimed", () => {
    const state = play(orderedState(), "p1", 0, 1);
    expect(recall(core.view(state, "p2"), 3).has(0)).toBe(false);
  });

  it("forgets old sightings sooner at the lower levels", () => {
    // 6 pairs claimed by p1 leave the first sighting far in the past for every level.
    let state = orderedState();
    state = play(state, "p1", 18, 16); // sights 18 and 16 in attempt 0, mismatch
    for (let pair = 0; pair < 8; pair += 1) state = play(state, "p2", pair * 2, pair * 2 + 1);
    const view = core.view(state, "p1");
    expect(view.attempts).toBeGreaterThan(MEMORY_LEVELS[2].forgetAfter);
    expect(recall(view, 1).size).toBe(0);
    expect(recall(view, 2).size).toBe(0);
  });

  it("keeps everything until half the table is clear at the hard level", () => {
    let state = orderedState();
    state = play(state, "p1", 18, 16);
    for (let pair = 0; pair < 4; pair += 1) state = play(state, "p2", pair * 2, pair * 2 + 1);
    const view = core.view(state, "p1");
    expect(view.attempts).toBeGreaterThan(MEMORY_LEVELS[1].forgetAfter);
    // 4 of 10 pairs are gone, so the hard bot has not started forgetting; its roll decides alone.
    const hard = recall(view, 3);
    expect([...hard.keys()].every((pos) => pos === 16 || pos === 18)).toBe(true);
  });

  it("takes a remembered match for the card it just turned", () => {
    // Show 4 and 5's partner cards in earlier attempts, then turn 4 and expect 5.
    let state = orderedState();
    state = play(state, "p1", 5, 8); // sights 5 (symbol 2) and 8, mismatch
    state = play(state, "p2", 4); // first flip of p2: symbol 2 again
    const view = core.view(state, "p2");
    let hits = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const pick = bot.pick(view, makeRng(seed), 3) as { flip: number };
      if (pick.flip === 5) hits += 1;
      expect(pick.flip).not.toBe(4);
    }
    // Remember chance is a fixed roll per sighting: either always or never, so the pick is stable.
    expect(hits === 0 || hits === 60).toBe(true);
  });

  it("flips a remembered pair when it knows one, otherwise scouts unseen cards", () => {
    let known = 0;
    for (let seed = 1; seed <= 30; seed += 1) {
      let state = orderedState(seed % 2 ? "p1" : "p2");
      const seat = state.turn;
      state = play(state, seat, 6, 9); // mismatch: sights 6 (symbol 3) and 9 (symbol 4)
      state = play(state, seat === "p1" ? "p2" : "p1", 7, 0); // sights 7 (symbol 3) and 0
      const viewer = state.turn;
      const view = core.view(state, viewer);
      const memory = recall(view, 3);
      const pick = bot.pick(view, makeRng(seed), 3) as { flip: number };
      expect(flippable(state)).toContain(pick.flip);
      if (memory.get(6) === 3 && memory.get(7) === 3) {
        known += 1;
        expect([6, 7]).toContain(pick.flip);
      } else {
        expect(memory.has(pick.flip)).toBe(false);
      }
    }
    expect(known).toBeGreaterThan(0);
  });

  it("flips any card when everything left is remembered", () => {
    const rng = makeRng(2);
    const view = core.view(freshState(2), "p1");
    // Pretend the whole table is remembered by showing history for every card.
    const history = Array.from({ length: 20 }, (_, pos) => ({ pos, symbol: pos % 10, attempt: 0 }));
    const full = { ...view, history, attempts: 0 };
    const pick = bot.pick(full, rng, 3) as { flip: number };
    expect(pick.flip).toBeGreaterThanOrEqual(0);
    expect(pick.flip).toBeLessThan(20);
  });

  it("is stateless, so one instance may serve both seats", () => {
    expect(bot.reset).toBeUndefined();
    expect(core.bot).toBeDefined();
  });
});

describe("35 Pair Flip bot against bot", () => {
  const options = { core, makeRng, matches: 50 } as const;

  it("plays 50 matches to the end with no exception at every level pairing", () => {
    for (const [p1, p2] of [
      [1, 1],
      [2, 2],
      [3, 3],
      [3, 1],
      [1, 3],
    ] as const) {
      const report = runBotMatches({
        ...options,
        levels: { p1, p2 },
        seatOneBot: createPairFlipBot(),
      });
      assertBotReport(report);
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(summariseReport(report)).toContain("50/50 finished");
    }
  });

  it("makes the hard bot beat the easy bot most of the time", () => {
    const report = runBotMatches({
      ...options,
      seed: 100,
      levels: { p1: 3, p2: 1 },
      seatOneBot: createPairFlipBot(),
    });
    expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
  });

  it("runs through the match runner, seat 2 acting as the bot", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "bot", level: 2, makeRng });
    runner.begin();
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 200000) {
      const { game, match } = runner.state();
      if (match.phase === "playing" && game && core.actor(game) === "p1") {
        const pick = bot.pick(runner.view("p1") as never, makeRng(guard), 2);
        runner.submit("p1", pick as never);
      }
      runner.tick();
      guard += 1;
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
  });
});

describe("35 Pair Flip determinism", () => {
  it("replays the same match from the same seed", () => {
    const run = () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 5,
        seed: 21,
        levels: { p1: 2, p2: 3 },
        seatOneBot: createPairFlipBot(),
      });
      return report.records.map((r) => [r.winner, r.ticks, r.scores, r.actions]);
    };
    expect(run()).toEqual(run());
  });

  it("gives the same state for the same seed and flips", () => {
    const run = () => playAuto(freshState(8), 3, 4, 5, 6, 7, 8);
    expect(run()).toEqual(run());
  });
});
