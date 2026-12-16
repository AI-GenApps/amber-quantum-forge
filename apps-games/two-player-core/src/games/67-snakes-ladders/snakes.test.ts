import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import type { Seat } from "../../match/seats";
import { BOT_PACE_SECONDS, BOT_THINK_TICKS, snakesBot } from "./bot";
import core, { meta, moveToken, snakesLaddersCore } from "./index";
import type { SnakesState } from "./types";

const { createRng } = await import("@web-games/kit");
const makeRng = (seed: number) => createRng(seed);

const context = (seed: number, firstSeat: Seat = "p1") => ({
  seed,
  options: {},
  rng: createRng(seed),
  firstSeat,
  mode: "friend" as const,
  level: null,
});

/** A state with chosen token squares, to test the rules at the edges. */
const at = (p1: number, p2: number, turn: Seat = "p1"): SnakesState => ({
  tokens: { p1, p2 },
  turn,
  winner: null,
  lastMove: null,
  rolls: 0,
});

/** An rng whose next die is a chosen value (rollDie uses range(1, 6)). */
const dieRng = (value: number) => {
  const rng = createRng(1);
  return { ...rng, range: () => value };
};

describe("snakes and ladders: metadata and setup", () => {
  it("exports the core and metadata", () => {
    expect(core).toBe(snakesLaddersCore);
    expect(core.id).toBe("67-snakes-ladders");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(meta).toEqual({
      id: 67,
      slug: "snakes-ladders",
      name: "Snakes & Ladders",
      arch: "CD",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.bot).toBe(snakesBot);
  });

  it("starts both tokens off the board and gives the first roll to the first seat", () => {
    for (const first of ["p1", "p2"] as const) {
      const state = core.init(context(5, first));
      expect(state.tokens).toEqual({ p1: 0, p2: 0 });
      expect(core.actor(state)).toBe(first);
      expect(core.outcome(state)).toBeNull();
    }
  });
});

describe("snakes and ladders: moves", () => {
  it("steps square by square and ends on the landing square", () => {
    const move = moveToken("p1", 10, 4);
    expect(move.steps).toEqual([11, 12, 13, 14]);
    expect(move.to).toBe(14);
    expect(move.jump).toBeNull();
  });

  it("climbs a ladder after landing on its foot (one jump only)", () => {
    const move = moveToken("p1", 1, 2);
    expect(move.steps).toEqual([2, 3]);
    expect(move.jump).toMatchObject({ kind: "ladder", from: 3, to: 24 });
    expect(move.to).toBe(24);
  });

  it("slides down a snake after landing on its head", () => {
    const move = moveToken("p2", 36, 5);
    expect(move.jump).toMatchObject({ kind: "snake", from: 41, to: 15 });
    expect(move.to).toBe(15);
  });

  it("does not chain jumps: a ladder top next to nothing stays put", () => {
    expect(moveToken("p1", 21, 3).to).toBe(24);
  });

  it("applies a roll, passes the turn and records the move", () => {
    const state = core.apply(at(0, 0), "p1", { type: "roll" }, { rng: dieRng(4) });
    expect(state.tokens).toEqual({ p1: 4, p2: 0 });
    expect(state.turn).toBe("p2");
    expect(state.lastMove?.roll).toBe(4);
    expect(state.rolls).toBe(1);
    expect(core.view(state, "p2").lastRoll).toBe(4);
  });

  it("does not change the state it was given", () => {
    const before = at(10, 20);
    const frozen = JSON.stringify(before);
    core.apply(before, "p1", { type: "roll" }, { rng: createRng(3) });
    expect(JSON.stringify(before)).toBe(frozen);
  });

  it("reaching 100 exactly wins the race", () => {
    const state = core.apply(at(94, 10), "p1", { type: "roll" }, { rng: dieRng(6) });
    expect(state.tokens.p1).toBe(100);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
  });

  it("a roll that overshoots 100 still wins", () => {
    const state = core.apply(at(10, 98, "p2"), "p2", { type: "roll" }, { rng: dieRng(5) });
    expect(state.tokens.p2).toBe(100);
    expect(state.lastMove?.steps).toEqual([99, 100]);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("a snake on 99 sends the token down instead of winning", () => {
    const state = core.apply(at(95, 3), "p1", { type: "roll" }, { rng: dieRng(4) });
    expect(state.tokens.p1).toBe(58);
    expect(core.outcome(state)).toBeNull();
    expect(state.turn).toBe("p2");
  });

  it("a ladder cannot be used to pass 100", () => {
    const state = core.apply(at(70, 1), "p1", { type: "roll" }, { rng: dieRng(5) });
    expect(state.tokens.p1).toBe(95);
    expect(core.outcome(state)).toBeNull();
  });

  it("tokens may share a square", () => {
    const state = core.apply(at(0, 6, "p1"), "p1", { type: "roll" }, { rng: dieRng(6) });
    expect(state.tokens).toEqual({ p1: 6, p2: 6 });
  });
});

describe("snakes and ladders: illegal input", () => {
  it("accepts a roll only from the seat to move", () => {
    const state = at(0, 0, "p1");
    expect(core.isLegal(state, "p1", { type: "roll" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "roll" })).toBe(false);
  });

  it("rejects unknown actions and anything after the race is won", () => {
    const state = at(0, 0, "p1");
    expect(core.isLegal(state, "p1", { type: "move" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    const won = core.apply(at(99, 0), "p1", { type: "roll" }, { rng: dieRng(1) });
    expect(core.isLegal(won, "p2", { type: "roll" })).toBe(false);
    expect(core.legalActions?.(won, "p2")).toEqual([]);
  });

  it("lists exactly one legal action for the seat to move", () => {
    expect(core.legalActions?.(at(0, 0, "p2"), "p2")).toEqual([{ type: "roll" }]);
    expect(core.legalActions?.(at(0, 0, "p2"), "p1")).toEqual([]);
  });

  it("the runner drops a roll out of turn", () => {
    const runner = createMatchRunner({ core, seed: 1, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 400 && runner.state().match.phase !== "playing"; i += 1) runner.tick();
    const turn = runner.state().game?.turn as Seat;
    expect(runner.submit(turn === "p1" ? "p2" : "p1", { type: "roll" })).toBe(false);
    expect(runner.submit(turn, { type: "roll" })).toBe(true);
  });
});

describe("snakes and ladders: views and determinism", () => {
  it("shows both tokens and the last die to both seats", () => {
    const state = core.apply(at(0, 0), "p1", { type: "roll" }, { rng: dieRng(2) });
    const mine = core.view(state, "p1");
    const theirs = core.view(state, "p2");
    expect(mine.tokens).toEqual(theirs.tokens);
    expect(mine.you).toBe("p1");
    expect(theirs.you).toBe("p2");
    expect(mine.turn).toBe("p2");
    expect(core.score?.(state)).toEqual(state.tokens);
  });

  it("plays the same race for the same seed", () => {
    const play = (): SnakesState => {
      const rng = createRng(77);
      let state = core.init(context(77));
      while (core.outcome(state) === null) {
        const seat = state.turn;
        state = core.apply(state, seat, { type: "roll" }, { rng });
      }
      return state;
    };
    expect(play()).toEqual(play());
    expect(play().tokens.p1 >= 100 || play().tokens.p2 >= 100).toBe(true);
  });

  it("every race ends, and either seat can win it", () => {
    const winners = new Set<Seat | null>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const rng = createRng(seed);
      let state = core.init(context(seed, seed % 2 === 0 ? "p1" : "p2"));
      let guard = 0;
      while (core.outcome(state) === null && guard < 2000) {
        state = core.apply(state, state.turn, { type: "roll" }, { rng });
        guard += 1;
      }
      expect(guard).toBeLessThan(2000);
      winners.add(state.winner);
    }
    expect(winners).toEqual(new Set(["p1", "p2"]));
  });
});

describe("snakes and ladders: bot", () => {
  const view = (state: SnakesState, seat: Seat) => core.view(state, seat);

  it("rolls on its turn at every level and never otherwise", () => {
    const rng = createRng(4);
    const state = at(5, 9, "p2");
    for (const level of BOT_LEVELS) {
      expect(snakesBot.pick(view(state, "p2"), rng, level as BotLevel)).toEqual({ type: "roll" });
      expect(snakesBot.pick(view(state, "p1"), rng, level as BotLevel)).toBeNull();
    }
  });

  it("does nothing once the race is won", () => {
    const won = core.apply(at(99, 0), "p1", { type: "roll" }, { rng: dieRng(1) });
    expect(snakesBot.pick(view(won, "p2"), createRng(1), 2)).toBeNull();
  });

  it("paces itself: easy waits longest, hard shortest", () => {
    expect(BOT_PACE_SECONDS).toEqual({ 1: 1.4, 2: 0.9, 3: 0.5 });
    expect(BOT_THINK_TICKS).toEqual({ 1: 84, 2: 54, 3: 30 });
    expect(core.botThinkTicks).toBe(BOT_THINK_TICKS);
  });

  it("only picks legal actions", () => {
    const rng = createRng(2);
    const state = core.init(context(2));
    const seat = state.turn;
    const action = snakesBot.pick(view(state, seat), rng, 3);
    expect(action && core.isLegal(state, seat, action)).toBe(true);
  });
});

describe("snakes and ladders: bot vs bot", () => {
  it("50 matches end with no errors at each level pair", () => {
    for (const level of BOT_LEVELS) {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 50,
        seed: 1000 + level,
        levels: { p1: level, p2: level },
        seatOneBot: { pick: snakesBot.pick },
      });
      assertBotReport(report);
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(report.draws).toBe(0);
    }
  });

  it("splits about evenly between the seats", () => {
    const report = runBotMatches({
      core,
      makeRng,
      matches: 50,
      seed: 7,
      levels: { p1: 3, p2: 3 },
      seatOneBot: { pick: snakesBot.pick },
    });
    expect(report.winRate.p1).toBeGreaterThan(0.25);
    expect(report.winRate.p1).toBeLessThan(0.75);
  });

  it("is repeatable: same seeds give the same results", () => {
    const run = () =>
      runBotMatches({ core, makeRng, matches: 10, seed: 9, seatOneBot: { pick: snakesBot.pick } });
    expect(run().records).toEqual(run().records);
  });
});
