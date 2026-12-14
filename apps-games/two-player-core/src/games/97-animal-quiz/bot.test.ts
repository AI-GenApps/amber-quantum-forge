import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import {
  DEDUCTION_THINK_TICKS,
  type DeductionAction,
  type DeductionState,
  yesCount,
} from "../2-mystery-faces/deduction";
import { askAndDone, fresh, makeRng, picked, play } from "./helpers.testkit";
import { ANIMAL_COUNT, animalQuizBot, animalQuizCore as core, roster } from "./index";

const levels: readonly BotLevel[] = BOT_LEVELS;
const all = roster.items.map((_, id) => id);
const split = (question: number, among: readonly number[] = all): number =>
  yesCount(roster, question, among);

const pick = (state: DeductionState, level: BotLevel, seed: number): DeductionAction | null =>
  animalQuizBot.pick(core.view(state, state.turn), makeRng(seed), level);

describe("97 animal quiz: bot basics", () => {
  it("is wired into the core with the shared think times", () => {
    expect(core.bot).toBe(animalQuizBot);
    expect(core.botThinkTicks).toBe(DEDUCTION_THINK_TICKS);
    expect(DEDUCTION_THINK_TICKS).toEqual({ 1: 66, 2: 54, 3: 42 });
  });

  it("picks its animal at random from its own generator", () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 60; seed += 1) {
      for (const level of levels) {
        const action = pick(fresh("p1"), level, seed);
        expect(action?.kind).toBe("pick");
        if (action?.kind === "pick") {
          expect(action.face).toBeGreaterThanOrEqual(0);
          expect(action.face).toBeLessThan(ANIMAL_COUNT);
          seen.add(action.face);
        }
      }
    }
    expect(seen.size).toBeGreaterThan(15);
    expect(pick(fresh("p1"), 2, 5)).toEqual(pick(fresh("p1"), 2, 5));
  });

  it("does nothing off turn or when the round is over", () => {
    expect(animalQuizBot.pick(core.view(fresh("p1"), "p2"), makeRng(1), 2)).toBeNull();
    const over = play(picked(0, 1), "p1", { kind: "guess", face: 1 });
    expect(animalQuizBot.pick(core.view(over, "p2"), makeRng(1), 3)).toBeNull();
  });

  it("taps done once it has seen the answer", () => {
    const state = play(picked(3, 4), "p1", { kind: "ask", question: 0 });
    for (const level of levels) expect(pick(state, level, 1)).toEqual({ kind: "done" });
  });

  it("only plays legal actions at every level, whole rounds through the core", () => {
    for (const level of levels) {
      for (let seed = 1; seed <= 25; seed += 1) {
        const rng = makeRng(seed);
        const botRng = makeRng(seed + 50);
        let state: DeductionState = core.init({
          seed,
          options: {},
          rng,
          firstSeat: seed % 2 ? "p1" : "p2",
          mode: "bot",
          level,
        });
        for (let step = 0; step < 150 && core.outcome(state) === null; step += 1) {
          const seat = core.actor(state) as Seat;
          const action = animalQuizBot.pick(core.view(state, seat), botRng, level);
          if (action === null) throw new Error("the bot passed on its own turn");
          expect(core.isLegal(state, seat, action)).toBe(true);
          state = core.apply(state, seat, action, { rng });
        }
        expect(core.outcome(state)).not.toBeNull();
      }
    }
  });
});

describe("97 animal quiz: question choice", () => {
  it("medium asks the question closest to an even split of the animals", () => {
    const closest = Math.min(...roster.questions.map((_, q) => Math.abs(split(q) - 12)));
    for (let seed = 1; seed <= 20; seed += 1) {
      const action = pick(picked(3, 4), 2, seed);
      expect(action?.kind).toBe("ask");
      if (action?.kind === "ask") expect(Math.abs(split(action.question) - 12)).toBe(closest);
    }
  });

  it("hard asks the question with the smallest worst case", () => {
    const worst = Math.min(...roster.questions.map((_, q) => Math.max(split(q), 24 - split(q))));
    for (let seed = 1; seed <= 20; seed += 1) {
      const action = pick(picked(3, 4), 3, seed);
      if (action?.kind === "ask") {
        expect(Math.max(split(action.question), 24 - split(action.question))).toBe(worst);
      } else {
        throw new Error("expected a question");
      }
    }
  });

  it("medium and hard guess only on a single animal, and guess it right", () => {
    // Ask medium questions for the owl until one candidate is left.
    for (const level of [2, 3] as const) {
      let state = picked(3, 19, "p1");
      const rng = makeRng(level);
      for (let step = 0; step < 60 && core.outcome(state) === null; step += 1) {
        const seat = state.turn;
        const action = animalQuizBot.pick(core.view(state, seat), rng, level) as DeductionAction;
        if (action.kind === "guess") {
          expect(core.view(state, seat).candidates).toHaveLength(1);
        }
        state = core.apply(state, seat, action, { rng });
      }
      expect(core.outcome(state)).not.toBeNull();
      expect(core.view(state, "p1").guess).not.toBeNull();
    }
  });

  it("easy guesses among three or fewer candidates and may ask at random", () => {
    const view = { ...core.view(picked(3, 4), "p1"), candidates: [1, 2, 3] };
    for (let seed = 1; seed <= 10; seed += 1) {
      const action = animalQuizBot.pick(view, makeRng(seed), 1);
      expect(action?.kind).toBe("guess");
      if (action?.kind === "guess") expect([1, 2, 3]).toContain(action.face);
    }
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 60; seed += 1) kinds.add(pick(picked(3, 4), 1, seed)?.kind ?? "");
    expect(kinds).toEqual(new Set(["ask"]));
  });

  it("never reads the rival's animal: the view carries no such field before the end", () => {
    const view = core.view(picked(3, 4), "p1");
    expect(JSON.stringify(view)).not.toContain('"secrets"');
    expect(view.reveal).toBeNull();
    const asked = core.view(askAndDone(picked(3, 4), 0), "p2");
    expect(asked.askedOfMe).toHaveLength(1);
  });

  it("throws a clear error when it has no candidate left", () => {
    const view = { ...core.view(picked(3, 4), "p1"), candidates: [] };
    expect(() => animalQuizBot.pick(view, makeRng(1), 2)).toThrow(/no candidate left/);
  });
});
