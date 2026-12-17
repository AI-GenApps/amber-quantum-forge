import { describe, expect, it } from "vitest";
import { createReactorBot } from "../bot/reactor";
import type { Bot } from "../bot/types";
import { otherSeat, type Seat } from "../match/seats";
import type { GameCore } from "../match/types";
import {
  assertBotReport,
  type BotHarnessOptions,
  runBotMatches,
  runLevelMatrix,
  summariseReport,
} from "./bot-vs-bot";

const { createRng } = await import("@web-games/kit");
const makeRng = (seed: number) => createRng(seed);

// ---- fixture 1: a turn game, take 1 to 3 from a pile, last one wins
interface Pile {
  readonly left: number;
  readonly turn: Seat;
  readonly winner: Seat | null;
}
type Take = { readonly take: number };

const pileBot: Bot<Pile, Take | null> = {
  pick: (view, rng, level) => {
    const max = Math.min(3, view.left);
    return { take: level === 3 ? view.left % 4 || rng.range(1, max) : rng.range(1, max) };
  },
};
const makePile = (bot: Bot<Pile, Take | null> | null = pileBot): GameCore<Pile, Take, Pile> => ({
  id: "0-pile",
  kind: "turn",
  match: { pointsToWin: 2, countdownTicks: 3, roundEndTicks: 2 },
  ...(bot ? { bot } : {}),
  botThinkTicks: { 1: 1, 2: 1, 3: 1 },
  init: ({ firstSeat }) => ({ left: 15, turn: firstSeat, winner: null }),
  actor: (s) => (s.winner ? null : s.turn),
  isLegal: (s, seat, a) => s.turn === seat && a.take >= 1 && a.take <= Math.min(3, s.left),
  apply: (s, seat, a) => {
    const left = s.left - a.take;
    return { left, turn: otherSeat(seat), winner: left === 0 ? seat : null };
  },
  outcome: (s) => (s.winner ? { winner: s.winner } : null),
  view: (s) => s,
});

// ---- fixture 2: a real-time tap race with a stateful reactor bot
interface Race {
  readonly tick: number;
  readonly taps: Record<Seat, number>;
}
interface RaceView extends Race {
  readonly you: Seat;
}
const makeReactor = () =>
  createReactorBot<RaceView, "tap">({
    cue: (v) => String(v.taps[v.you]),
    tick: (v) => v.tick,
    respond: () => "tap",
  });
const race: GameCore<Race, "tap", RaceView> = {
  id: "0-race",
  kind: "realtime",
  match: { pointsToWin: 2, countdownTicks: 5, roundEndTicks: 5 },
  bot: makeReactor(),
  init: () => ({ tick: 0, taps: { p1: 0, p2: 0 } }),
  actor: () => "both",
  isLegal: () => true,
  apply: (s, seat) => ({ ...s, taps: { ...s.taps, [seat]: s.taps[seat] + 1 } }),
  step: (s) => ({ ...s, tick: s.tick + 1 }),
  outcome: (s) => (s.taps.p1 >= 5 ? { winner: "p1" } : s.taps.p2 >= 5 ? { winner: "p2" } : null),
  view: (s, seat) => ({ ...s, you: seat }),
};

const base = <S, A, V>(core: GameCore<S, A, V>): BotHarnessOptions<S, A, V> => ({
  core,
  makeRng,
  seed: 1,
});

describe("bot-vs-bot harness: turn game", () => {
  it("plays every match to the end and reports win statistics", () => {
    const report = runBotMatches({ ...base(makePile()), matches: 30 });
    expect(report.game).toBe("0-pile");
    expect(report.matches).toBe(30);
    expect(report.finished).toBe(30);
    expect(report.timeouts + report.errors).toBe(0);
    expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(30);
    expect(report.winRate.p1 + report.winRate.p2 + report.drawRate).toBeCloseTo(1);
    expect(report.meanRounds).toBeGreaterThanOrEqual(2);
    expect(report.meanTicks).toBeGreaterThan(0);
    for (const record of report.records) {
      expect(record.status).toBe("finished");
      expect(record.actions.p1).toBeGreaterThan(0);
      expect(record.actions.p2).toBeGreaterThan(0);
      expect(record.winner).not.toBeNull();
    }
    expect(assertBotReport(report)).toBe(report);
  });

  it("is deterministic for the same seed and differs for another", () => {
    const a = runBotMatches({ ...base(makePile()), matches: 8 });
    const b = runBotMatches({ ...base(makePile()), matches: 8 });
    expect(a).toEqual(b);
    const c = runBotMatches({ ...base(makePile()), matches: 8, seed: 99 });
    expect(c.records.map((r) => r.ticks)).not.toEqual(a.records.map((r) => r.ticks));
  });

  it("lets the hard bot beat the easy bot, and levels flow to both seats", () => {
    const report = runBotMatches({
      ...base(makePile()),
      matches: 40,
      levels: { p1: 3, p2: 1 },
    });
    expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
    expect(report.levels).toEqual({ p1: 3, p2: 1 });
  });

  it("runs a level matrix and summarises it", () => {
    const cells = runLevelMatrix({ ...base(makePile()), matches: 6 });
    expect(cells.map((c) => `${c.p1}${c.p2}`)).toEqual(["11", "22", "33", "31", "13"]);
    for (const cell of cells) {
      expect(cell.report.finished).toBe(6);
      expect(cell.report.levels).toEqual({ p1: cell.p1, p2: cell.p2 });
    }
    const line = summariseReport(cells[0]?.report as never);
    expect(line).toContain("0-pile L1v1: 6/6 finished");
    const custom = runLevelMatrix({ ...base(makePile()), matches: 2 }, [[2, 3]]);
    expect(custom).toHaveLength(1);
  });

  it("honours a rounds-and-points config", () => {
    const report = runBotMatches({
      ...base(makePile()),
      matches: 5,
      config: { pointsToWin: 1, maxRounds: 1 },
    });
    expect(report.records.every((r) => r.rounds === 1)).toBe(true);
  });

  it("uses a separate bot for seat 1 when asked", () => {
    let calls = 0;
    const counting: Bot<Pile, Take | null> = {
      pick: (view, rng, level) => {
        calls += 1;
        return pileBot.pick(view, rng, level);
      },
    };
    const report = runBotMatches({ ...base(makePile()), matches: 3, seatOneBot: counting });
    expect(report.finished).toBe(3);
    expect(calls).toBeGreaterThan(3);
  });

  it("can draw: a game whose rounds all end level", () => {
    const level: GameCore<Pile, Take, Pile> = {
      ...makePile(),
      id: "0-level",
      outcome: (s) => (s.winner ? { winner: "draw" } : null),
    };
    const report = runBotMatches({ ...base(level), matches: 4 });
    expect(report.draws).toBe(4);
    expect(report.drawRate).toBe(1);
  });
});

describe("bot-vs-bot harness: real-time game", () => {
  it("finishes with a bot per seat, each with its own timer", () => {
    const report = runBotMatches({
      ...base(race),
      matches: 10,
      seatOneBot: makeReactor(),
      levels: { p1: 3, p2: 1 },
    });
    expect(report.finished).toBe(10);
    expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
    assertBotReport(report);
  });
});

describe("bot-vs-bot harness: faults are reported, not thrown", () => {
  it("records a match that never ends as a timeout", () => {
    const endless: GameCore<Pile, Take, Pile> = {
      ...makePile(),
      outcome: () => null,
      actor: () => null,
    };
    const report = runBotMatches({ ...base(endless), matches: 2, maxTicks: 50 });
    expect(report.timeouts).toBe(2);
    expect(report.finished).toBe(0);
    expect(report.winRate).toEqual({ p1: 0, p2: 0 });
    expect(report.meanTicks).toBe(0);
    expect(() => assertBotReport(report)).toThrow("did not end within");
    expect(() => assertBotReport(report, { allowTimeouts: true })).not.toThrow();
  });

  it("records an illegal action by the seat 1 bot", () => {
    const cheat: Bot<Pile, Take | null> = { pick: () => ({ take: 9 }) };
    const report = runBotMatches({ ...base(makePile()), matches: 2, seatOneBot: cheat });
    expect(report.errors).toBe(2);
    expect(report.records[0]).toMatchObject({
      status: "error",
      winner: null,
      error: "0-pile: the seat 1 bot chose an action the rules refuse",
    });
    expect(() => assertBotReport(report)).toThrow("threw: 0-pile: the seat 1 bot");
  });

  it("records an illegal action by the seat 2 bot", () => {
    const cheat: Bot<Pile, Take | null> = { pick: () => ({ take: 9 }) };
    const report = runBotMatches({
      ...base(makePile(cheat)),
      matches: 1,
      seatOneBot: pileBot,
    });
    expect(report.records[0]?.error).toContain("the bot chose an action the rules refuse");
  });

  it("records a game rule that throws", () => {
    const broken: GameCore<Pile, Take, Pile> = {
      ...makePile(),
      apply: () => {
        throw "boom";
      },
    };
    const report = runBotMatches({ ...base(broken), matches: 1 });
    expect(report.records[0]).toMatchObject({ status: "error", error: "boom" });
  });

  it("fails the assertion when a seat never acts", () => {
    const passive: GameCore<Pile, Take, Pile> = makePile({ pick: () => null });
    const report = runBotMatches({
      ...base(passive),
      matches: 1,
      seatOneBot: { pick: () => null },
      maxTicks: 40,
    });
    // Nobody acts: the run times out, and no seat took an action.
    expect(report.timeouts).toBe(1);
    const synthetic = { ...report, finished: 1 };
    expect(() => assertBotReport(synthetic, { allowTimeouts: true })).toThrow("p1 took 0 actions");
    expect(() =>
      assertBotReport(synthetic, { allowTimeouts: true, minActionsPerSeat: 0 }),
    ).not.toThrow();
  });
});

describe("bot-vs-bot harness: bad setup fails fast", () => {
  it("rejects a game without a bot", () => {
    expect(() => runBotMatches(base(makePile(null)))).toThrow("has no bot to play seat 1");
  });

  it("rejects bad levels and match counts", () => {
    expect(() => runBotMatches({ ...base(makePile()), levels: { p1: 4 as never, p2: 1 } })).toThrow(
      "p1 needs a bot level",
    );
    expect(() => runBotMatches({ ...base(makePile()), levels: { p1: 1, p2: 0 as never } })).toThrow(
      "p2 needs a bot level",
    );
    expect(() => runBotMatches({ ...base(makePile()), matches: 0 })).toThrow("matches");
  });
});
