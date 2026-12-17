import { describe, expect, it } from "vitest";
import type { Bot } from "../bot/types";
import { otherSeat, type Seat } from "../match/seats";
import { type MatchRules, playBotMatch, tallyBotMatches } from "./rules";

const { createRng } = await import("@web-games/kit");

/** Take 1 to 3 from a pile of 21; whoever takes the last one wins. */
interface Pile {
  left: number;
  turn: Seat;
  last: Seat | null;
}
const rules: MatchRules<Pile, number> = {
  initial: () => ({ left: 21, turn: "p1", last: null }),
  actor: (s) => s.turn,
  isLegal: (s, n) => Number.isInteger(n) && n >= 1 && n <= Math.min(3, s.left),
  apply: (s, n) => ({ left: s.left - n, turn: otherSeat(s.turn), last: s.turn }),
  outcome: (s) => (s.left === 0 ? s.last : null),
};

const nimBot: Bot<Pile, number> = {
  pick(state, rng, level) {
    const max = Math.min(3, state.left);
    const perfect = state.left % 4 || rng.range(1, max);
    return level === 3 ? Math.min(perfect, max) : rng.range(1, max);
  },
};
const cheat: Bot<Pile, number> = { pick: () => 9 };
const levels = { p1: 3, p2: 1 } as const;

describe("bot match harness", () => {
  it("plays a match to the end and reports plies", () => {
    const result = playBotMatch(
      rules,
      { p1: nimBot, p2: nimBot },
      { seed: 1, rng: createRng(1), levels },
    );
    expect(result.winner).not.toBe("unfinished");
    expect(result.plies).toBeGreaterThan(0);
  });

  it("lets the hard bot beat the easy one almost always", () => {
    const tally = tallyBotMatches(
      rules,
      { p1: nimBot, p2: nimBot },
      { seed: 7, rng: createRng(7), levels, matches: 60 },
    );
    expect(tally.wins.p1 + tally.wins.p2).toBe(60);
    expect(tally.wins.p1).toBeGreaterThanOrEqual(55);
  });

  it("refuses an illegal bot action", () => {
    expect(() =>
      playBotMatch(rules, { p1: cheat, p2: nimBot }, { seed: 1, rng: createRng(1), levels }),
    ).toThrow("p1 chose an illegal action at ply 0");
  });

  it("stops a match that never ends", () => {
    const endless: MatchRules<number, number> = {
      initial: () => 0,
      actor: () => "p1",
      isLegal: () => true,
      apply: (s) => s + 1,
      outcome: () => null,
    };
    const idle: Bot<number, number> = { pick: () => 0 };
    const result = playBotMatch(
      endless,
      { p1: idle, p2: idle },
      {
        seed: 1,
        rng: createRng(1),
        levels,
        maxPlies: 10,
      },
    );
    expect(result).toMatchObject({ winner: "unfinished", plies: 10 });
  });
});
