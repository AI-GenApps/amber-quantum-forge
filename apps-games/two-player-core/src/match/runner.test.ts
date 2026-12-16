import { describe, expect, it } from "vitest";
import type { Bot } from "../bot/types";
import { createMatchRunner, DEFAULT_BOT_THINK_TICKS, type MatchRunner, roundSeed } from "./runner";
import { otherSeat, type Seat } from "./seats";
import type { GameCore } from "./types";

const { createRng } = await import("@web-games/kit");
const makeRng = (seed: number) => createRng(seed);

// ---- a turn-based game: take 1 to 3 from a pile, the last one to take wins
interface Pile {
  left: number;
  turn: Seat;
  winner: Seat | null;
  coin: number;
}
type Take = { take: number };
const takeBot: Bot<Pile, Take | null> = {
  pick: (view, _rng, level) => ({ take: level === 3 ? view.left % 4 || 1 : 1 }),
};
const pile: GameCore<Pile, Take, Pile> = {
  id: "0-pile",
  kind: "turn",
  match: { pointsToWin: 2, countdownTicks: 3, roundEndTicks: 2 },
  bot: takeBot,
  botThinkTicks: { 1: 2, 2: 2, 3: 2 },
  init: ({ firstSeat, rng }) => ({ left: 7, turn: firstSeat, winner: null, coin: rng.int(1000) }),
  actor: (s) => (s.winner ? null : s.turn),
  isLegal: (s, seat, a) => s.turn === seat && a.take >= 1 && a.take <= Math.min(3, s.left),
  apply: (s, seat, a) => {
    const left = s.left - a.take;
    return { ...s, left, turn: otherSeat(seat), winner: left === 0 ? seat : null };
  },
  outcome: (s) => (s.winner ? { winner: s.winner } : null),
  view: (s) => s,
};

// ---- a real-time game: tap to count, first to 3 taps, time counted in steps
interface Race {
  taps: Record<Seat, number>;
  time: number;
  roll: number;
}
const race: GameCore<Race, "tap", Race> = {
  id: "0-race",
  kind: "realtime",
  match: { pointsToWin: 1, countdownTicks: 2, roundEndTicks: 2 },
  bot: { pick: () => "tap" },
  init: ({ rng }) => ({ taps: { p1: 0, p2: 0 }, time: 0, roll: rng.int(1_000_000) }),
  actor: () => "both",
  isLegal: () => true,
  apply: (s, seat) => ({ ...s, taps: { ...s.taps, [seat]: s.taps[seat] + 1 } }),
  step: (s, { rng }) => ({ ...s, time: s.time + 1, roll: s.roll + rng.int(10) }),
  outcome: (s) => (s.taps.p1 >= 3 ? { winner: "p1" } : s.taps.p2 >= 3 ? { winner: "p2" } : null),
  view: (s) => s,
};

const start = <S, A, V>(runner: MatchRunner<S, A, V>, steps: number): void => {
  runner.begin();
  for (let i = 0; i < steps; i += 1) runner.tick();
};

describe("round seeds", () => {
  it("differ by round and rematch, and are stable", () => {
    expect(roundSeed(1, 1)).toBe(roundSeed(1, 1));
    expect(roundSeed(1, 1)).not.toBe(roundSeed(1, 2));
    expect(roundSeed(1, 1, 0)).not.toBe(roundSeed(1, 1, 1));
    expect(roundSeed(1, 1)).not.toBe(roundSeed(2, 1));
  });
});

describe("match runner: round number", () => {
  it("passes the round number to init, from 1", () => {
    const rounds: Array<number | undefined> = [];
    const counted: GameCore<Pile, Take, Pile> = {
      ...pile,
      init: (context) => {
        rounds.push(context.round);
        return pile.init(context);
      },
    };
    const runner = createMatchRunner({
      core: counted,
      seed: 5,
      mode: "friend",
      config: { maxRounds: 2 },
      makeRng,
    });
    start(runner, 3);
    for (const [seat, take] of [
      ["p1", 3],
      ["p2", 3],
      ["p1", 1],
    ] as const) {
      runner.submit(seat, { take });
    }
    for (let i = 0; i < 2; i += 1) runner.tick();
    expect(runner.state().match.round).toBe(2);
    expect(rounds.at(0)).toBe(1);
    expect(rounds.at(-1)).toBe(2);
  });
});

describe("match runner: setup rules", () => {
  it("needs a level and a bot for a bot match, and a step for a real-time game", () => {
    expect(() => createMatchRunner({ core: pile, seed: 1, mode: "bot", makeRng })).toThrow(
      "level 1 to 3",
    );
    const { bot: _bot, ...withoutBot } = pile;
    expect(() =>
      createMatchRunner({ core: withoutBot, seed: 1, mode: "bot", level: 1, makeRng }),
    ).toThrow("no bot");
    const { step: _step, ...withoutStep } = race;
    expect(() =>
      createMatchRunner({ core: withoutStep, seed: 1, mode: "friend", makeRng }),
    ).toThrow("step function");
  });
});

describe("match runner: turn-based friend match", () => {
  const make = () => createMatchRunner({ core: pile, seed: 5, mode: "friend", makeRng });

  it("counts down, then accepts only the seat to move", () => {
    const runner = make();
    runner.begin();
    expect(runner.state().match.phase).toBe("countdown");
    expect(runner.submit("p1", { take: 1 })).toBe(false);
    for (let i = 0; i < 3; i += 1) runner.tick();
    expect(runner.state().match.phase).toBe("playing");
    expect(runner.submit("p2", { take: 1 })).toBe(false);
    expect(runner.submit("p1", { take: 9 })).toBe(false);
    expect(runner.submit("p1", { take: 2 })).toBe(true);
    expect(runner.state().game?.left).toBe(5);
    expect(runner.submit("p1", { take: 1 })).toBe(false);
  });

  it("plays rounds to a match result and alternates the first seat", () => {
    const runner = createMatchRunner({
      core: pile,
      seed: 5,
      mode: "friend",
      config: { maxRounds: 2 },
      makeRng,
    });
    const events: string[] = [];
    runner.subscribe((e) => events.push(e.type));
    start(runner, 3);
    expect(runner.state().game?.turn).toBe("p1");
    for (const [seat, take] of [
      ["p1", 3],
      ["p2", 3],
      ["p1", 1],
    ] as const) {
      expect(runner.submit(seat, { take })).toBe(true);
    }
    expect(runner.state().match.phase).toBe("round-end");
    expect(runner.state().match.scores).toEqual({ p1: 1, p2: 0 });
    for (let i = 0; i < 2; i += 1) runner.tick();
    expect(runner.state().match.round).toBe(2);
    for (let i = 0; i < 3; i += 1) runner.tick();
    expect(runner.state().game?.turn).toBe("p2");
    for (const [seat, take] of [
      ["p2", 3],
      ["p1", 3],
      ["p2", 1],
    ] as const) {
      runner.submit(seat, { take });
    }
    for (let i = 0; i < 2; i += 1) runner.tick();
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.scores).toEqual({ p1: 1, p2: 1 });
    expect(match.winner).toBe("draw");
    expect(events).toContain("go");
    expect(events.filter((e) => e === "round-end")).toHaveLength(2);
    expect(events.at(-1)).toBe("match-end");
  });

  it("rematches with a fresh score and quits back to setup", () => {
    const runner = createMatchRunner({
      core: { ...pile, match: { ...pile.match, pointsToWin: 1 } },
      seed: 5,
      mode: "friend",
      makeRng,
    });
    start(runner, 3);
    runner.submit("p1", { take: 3 });
    runner.submit("p2", { take: 3 });
    runner.submit("p1", { take: 1 });
    for (let i = 0; i < 2; i += 1) runner.tick();
    expect(runner.state().match.phase).toBe("match-end");
    runner.rematch();
    expect(runner.state().match.phase).toBe("countdown");
    // A double tap is a no-op rather than a throw.
    expect(() => runner.rematch()).not.toThrow();
    expect(runner.state().match.phase).toBe("countdown");
    expect(runner.state().match.matches).toBe(1);
    expect(runner.state().match.scores).toEqual({ p1: 0, p2: 0 });
    expect(runner.state().game?.left).toBe(7);
    runner.quit();
    expect(runner.state().match.phase).toBe("setup");
    expect(runner.state().game).toBeNull();
  });

  it("ignores ticks and actions while paused", () => {
    const runner = make();
    start(runner, 3);
    runner.pause();
    const before = runner.state().tick;
    runner.tick();
    expect(runner.state().tick).toBe(before);
    expect(runner.submit("p1", { take: 1 })).toBe(false);
    runner.resume();
    expect(runner.submit("p1", { take: 1 })).toBe(true);
  });
});

describe("match runner: bot match", () => {
  const make = (level: 1 | 2 | 3) =>
    createMatchRunner({ core: pile, seed: 9, mode: "bot", level, makeRng });

  it("plays seat 2 through the normal action path after its think time", () => {
    const runner = make(3);
    expect(runner.isBot("p2")).toBe(true);
    expect(runner.isBot("p1")).toBe(false);
    start(runner, 3);
    expect(runner.submit("p2", { take: 1 })).toBe(false);
    runner.submit("p1", { take: 1 });
    expect(runner.state().game?.turn).toBe("p2");
    runner.tick();
    expect(runner.state().game?.turn).toBe("p2");
    runner.tick();
    runner.tick();
    expect(runner.state().game?.turn).toBe("p1");
    const log = runner.log();
    expect(log.map((e) => [e.seat, e.bot])).toEqual([
      ["p1", false],
      ["p2", true],
    ]);
  });

  it("thinks longer at lower levels by default", () => {
    expect(DEFAULT_BOT_THINK_TICKS[1]).toBeGreaterThan(DEFAULT_BOT_THINK_TICKS[3]);
  });

  it("fails fast when the bot chooses an action the rules refuse", () => {
    const cheat = createMatchRunner({
      core: { ...pile, bot: { pick: () => ({ take: 9 }) } },
      seed: 1,
      mode: "bot",
      level: 1,
      makeRng,
    });
    start(cheat, 3);
    cheat.submit("p1", { take: 1 });
    expect(() => {
      for (let i = 0; i < 5; i += 1) cheat.tick();
    }).toThrow("refuse");
  });
});

describe("match runner: pass the device", () => {
  const hidden = { ...pile, passDevice: true };

  it("holds play until the device is handed over in a friend match", () => {
    const runner = createMatchRunner({ core: hidden, seed: 1, mode: "friend", makeRng });
    const handoffs: Seat[] = [];
    runner.subscribe((e) => e.type === "handoff" && handoffs.push(e.to));
    start(runner, 3);
    runner.submit("p1", { take: 1 });
    expect(runner.state().holdFor).toBe("p2");
    expect(runner.submit("p2", { take: 1 })).toBe(false);
    runner.release();
    expect(runner.state().holdFor).toBeNull();
    expect(runner.submit("p2", { take: 1 })).toBe(true);
    expect(handoffs).toEqual(["p2", "p1"]);
  });

  it("never holds in a bot match", () => {
    const runner = createMatchRunner({ core: hidden, seed: 1, mode: "bot", level: 1, makeRng });
    start(runner, 3);
    runner.submit("p1", { take: 1 });
    expect(runner.state().holdFor).toBeNull();
  });
});

describe("match runner: real-time game and determinism", () => {
  it("steps the game once per tick and drives the bot every step", () => {
    const runner = createMatchRunner({ core: race, seed: 2, mode: "bot", level: 2, makeRng });
    start(runner, 2);
    expect(runner.state().match.phase).toBe("playing");
    runner.tick();
    runner.tick();
    expect(runner.state().game?.time).toBe(2);
    expect(runner.state().game?.taps.p2).toBe(2);
    runner.tick();
    expect(runner.state().match.phase).toBe("round-end");
    expect(runner.state().match.scores).toEqual({ p1: 0, p2: 1 });
  });

  const script = (runner: MatchRunner<Race, "tap", Race>): string => {
    runner.begin();
    for (let i = 0; i < 40; i += 1) {
      runner.tick();
      if (i % 5 === 3) runner.submit("p1", "tap");
      if (i % 7 === 4) runner.submit("p2", "tap");
    }
    return JSON.stringify([runner.state(), runner.log()]);
  };

  it("gives the same match for the same seed and inputs, and a different one for another seed", () => {
    const a = script(createMatchRunner({ core: race, seed: 77, mode: "friend", makeRng }));
    const b = script(createMatchRunner({ core: race, seed: 77, mode: "friend", makeRng }));
    const c = script(createMatchRunner({ core: race, seed: 78, mode: "friend", makeRng }));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});
