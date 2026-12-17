import { describe, expect, it } from "vitest";
import {
  candidatesAfter,
  createDeductionBot,
  createDeductionCore,
  createDeductionRules,
  type DeductionRoster,
  rosterError,
  yesCount,
} from "./deduction";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

/** A tiny roster of numbers 0 to 5 to show the engine does not depend on faces. */
const numbers: DeductionRoster<number> = {
  items: [0, 1, 2, 3, 4, 5],
  questions: [
    { label: "even?", test: (n) => n % 2 === 0 },
    { label: "above two?", test: (n) => n > 2 },
    { label: "is five?", test: (n) => n === 5 },
  ],
};

describe("deduction engine: another roster", () => {
  it("filters candidates and counts splits for any roster", () => {
    expect(yesCount(numbers, 0, [0, 1, 2, 3, 4, 5])).toBe(3);
    expect(candidatesAfter(numbers, [{ question: 1, answer: true }])).toEqual([3, 4, 5]);
    expect(
      candidatesAfter(numbers, [
        { question: 1, answer: true },
        { question: 0, answer: false },
      ]),
    ).toEqual([3, 5]);
    expect(candidatesAfter(numbers, [{ question: 99, answer: false }])).toEqual([0, 1, 2, 3, 4, 5]);
    expect(rosterError(numbers, 1, 5)).toBeNull();
    expect(rosterError(numbers, 2, 5)).toMatch(/is five\?/);
  });

  it("builds a working core from a roster, an id and a bot", () => {
    const bot = createDeductionBot(numbers);
    const game = createDeductionCore("97-test", numbers, bot);
    expect(game.id).toBe("97-test");
    expect(game.passDevice).toBe(true);
    const rng = makeRng(3);
    let state = game.init({ seed: 3, options: {}, rng, firstSeat: "p1", mode: "bot", level: 2 });
    let guard = 0;
    while (game.outcome(state) === null && guard < 100) {
      const seat = game.actor(state);
      if (seat === null || seat === "both") throw new Error("no actor");
      const action = bot.pick(game.view(state, seat), rng, 3);
      expect(action).not.toBeNull();
      state = game.apply(state, seat, action as never, { rng });
      guard += 1;
    }
    expect(game.outcome(state)).not.toBeNull();
  });

  it("refuses a roster with fewer than two items or no question", () => {
    expect(() => createDeductionRules({ items: [1], questions: numbers.questions })).toThrow(
      /at least two items/,
    );
    expect(() => createDeductionRules({ items: [1, 2], questions: [] })).toThrow(
      /at least one question/,
    );
  });

  it("is the same engine that runs Mystery Faces", () => {
    expect(core.passDevice).toBe(true);
    expect(core.botThinkTicks).toEqual({ 1: 66, 2: 54, 3: 42 });
  });
});
