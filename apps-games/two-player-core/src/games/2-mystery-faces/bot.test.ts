import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { act, fresh, makeRng, picked } from "./helpers.testkit";
import {
  core,
  createDeductionBot,
  DEFAULT_DEDUCTION_LEVELS,
  type DeductionAction,
  type DeductionState,
  FACES,
  mysteryFacesBot,
  roster,
  yesCount,
} from "./index";

const pick = (state: DeductionState, level: 1 | 2 | 3, seed: number): DeductionAction | null =>
  mysteryFacesBot.pick(core.view(state, state.turn), makeRng(seed), level);

describe("2 mystery faces: bot legality", () => {
  it.each(BOT_LEVELS)("level %s plays whole rounds with only legal actions", (level) => {
    const rng = makeRng(10 + level);
    for (let game = 0; game < 40; game += 1) {
      let state = fresh(game % 2 === 0 ? "p1" : "p2", game);
      let guard = 0;
      while (core.outcome(state) === null && guard < 300) {
        const seat = state.turn;
        const action = mysteryFacesBot.pick(core.view(state, seat), rng, level);
        expect(action).not.toBeNull();
        expect(core.isLegal(state, seat, action as DeductionAction)).toBe(true);
        state = core.apply(state, seat, action as DeductionAction, { rng });
        guard += 1;
      }
      expect(core.outcome(state)).not.toBeNull();
    }
  });

  it("does nothing when it is not its turn or the round is over", () => {
    const state = fresh("p1");
    expect(mysteryFacesBot.pick(core.view(state, "p2"), makeRng(1), 3)).toBeNull();
    const over = act(picked(), "p1", { kind: "guess", face: 0 });
    expect(mysteryFacesBot.pick(core.view(over, "p1"), makeRng(1), 2)).toBeNull();
  });

  it("picks a secret from its own generator, spreading over the roster", () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 60; seed += 1) {
      const action = pick(fresh("p1"), 2, seed);
      expect(action?.kind).toBe("pick");
      if (action?.kind === "pick") seen.add(action.face);
    }
    expect(seen.size).toBeGreaterThan(15);
  });

  it("taps done once it has seen the answer", () => {
    const state = act(picked("p1", 3, 1), "p1", { kind: "ask", question: 0 });
    for (const level of BOT_LEVELS) expect(pick(state, level, 1)).toEqual({ kind: "done" });
  });

  it("throws a clear error when it has no candidate left", () => {
    const state = picked("p1", 3, 1);
    const view = { ...core.view(state, "p1"), candidates: [] };
    expect(() => mysteryFacesBot.pick(view, makeRng(1), 2)).toThrow(/no candidate left/);
  });
});

describe("2 mystery faces: bot strategy", () => {
  const all = FACES.map((_, id) => id);
  const split = (question: number, among = all): number => yesCount(roster, question, among);
  const closestToHalf = Math.min(...roster.questions.map((_, q) => Math.abs(split(q) - 15)));

  it("medium asks the question closest to an even split of its candidates", () => {
    for (let seed = 0; seed < 30; seed += 1) {
      const action = pick(picked("p1", 3, 1), 2, seed);
      expect(action?.kind).toBe("ask");
      if (action?.kind === "ask") expect(Math.abs(split(action.question) - 15)).toBe(closestToHalf);
    }
  });

  it("hard asks the question with the smallest worst case", () => {
    const worst = Math.min(...roster.questions.map((_, q) => Math.max(split(q), 30 - split(q))));
    const seen = new Set<number>();
    for (let seed = 0; seed < 40; seed += 1) {
      const action = pick(picked("p1", 3, 1), 3, seed);
      if (action?.kind !== "ask") throw new Error("expected a question");
      expect(Math.max(split(action.question), 30 - split(action.question))).toBe(worst);
      seen.add(action.question);
    }
    expect(seen.size).toBeGreaterThanOrEqual(1);
  });

  it("easy asks a random question about four turns in ten, even a useless one", () => {
    const questions = new Set<number>();
    let balanced = 0;
    for (let seed = 0; seed < 400; seed += 1) {
      const action = pick(picked("p1", 3, 1), 1, seed);
      if (action?.kind !== "ask") throw new Error("expected a question");
      questions.add(action.question);
      if (Math.abs(split(action.question) - 15) === closestToHalf) balanced += 1;
    }
    expect(questions.size).toBeGreaterThan(8);
    expect(balanced).toBeGreaterThan(200);
    expect(balanced).toBeLessThan(380);
    expect(DEFAULT_DEDUCTION_LEVELS[1].randomQuestion).toBe(0.4);
  });

  /** p1 has asked every question; whatever stays in its candidate list is all it can know. */
  const exhausted = (secret: number): DeductionState => {
    let state = picked("p1", 3, secret);
    for (let q = 0; q < roster.questions.length; q += 1) {
      state = act(act(state, "p1", { kind: "ask", question: q }), "p1", { kind: "done" });
      state = act(act(state, "p2", { kind: "ask", question: q }), "p2", { kind: "done" });
    }
    return state;
  };

  it("guesses a candidate once every question is used up", () => {
    const state = exhausted(1);
    const view = core.view(state, "p1");
    expect(view.candidates).toContain(1);
    expect(view.asked).toHaveLength(18);
    for (const level of BOT_LEVELS) {
      const action = pick(state, level, 3);
      expect(action?.kind).toBe("guess");
      if (action?.kind === "guess") expect(view.candidates).toContain(action.face);
    }
  });

  it("medium and hard guess only when one candidate is left; easy at three or fewer", () => {
    const view = core.view(exhausted(1), "p1");
    const fakeView = (candidates: readonly number[]) => ({ ...view, candidates, asked: [] });
    const bot = (candidates: readonly number[], level: 1 | 2 | 3, seed = 1) =>
      mysteryFacesBot.pick(fakeView(candidates), makeRng(seed), level);
    expect(bot([4], 2)).toEqual({ kind: "guess", face: 4 });
    expect(bot([4], 3)).toEqual({ kind: "guess", face: 4 });
    expect(bot([4, 5, 6], 1)?.kind).toBe("guess");
    const three = new Set<number>();
    for (let seed = 0; seed < 40; seed += 1) {
      const action = bot([4, 5, 6], 1, seed);
      if (action?.kind === "guess") three.add(action.face);
    }
    expect([...three].sort()).toEqual([4, 5, 6]);
    expect(bot([4, 5], 2)?.kind).toBe("ask");
    expect(bot([4, 5], 3)?.kind).toBe("ask");
  });

  it("guesses a candidate at random when no question is left that splits them", () => {
    const state = picked("p1", 3, 1);
    const view = core.view(state, "p1");
    // two faces that no question tells apart cannot be built from this roster, so use a tiny roster
    const tiny = {
      items: ["a", "a", "b"],
      questions: [{ label: "is b?", test: (item: string) => item === "b" }],
    };
    const bot = createDeductionBot(tiny);
    const fake = { ...view, candidates: [0, 1], asked: [] };
    expect(bot.pick(fake, makeRng(1), 3)?.kind).toBe("guess");
    expect(bot.pick(fake, makeRng(1), 2)?.kind).toBe("guess");
    const easy = { ...view, candidates: [0, 1, 2], asked: [{ question: 0, answer: true }] };
    expect(bot.pick(easy, makeRng(1), 1)?.kind).toBe("guess");
    const many = { ...view, candidates: [0, 1, 2, 2], asked: [{ question: 0, answer: true }] };
    expect(bot.pick(many, makeRng(1), 1)?.kind).toBe("guess");
  });

  it("never reads the rival's secret: its choice is the same whatever the rival holds", () => {
    const a = picked("p1", 3, 1);
    const b = picked("p1", 3, 20);
    for (const level of BOT_LEVELS) {
      expect(pick({ ...a, turn: "p1" }, level, 7)).toEqual(pick({ ...b, turn: "p1" }, level, 7));
    }
  });
});
