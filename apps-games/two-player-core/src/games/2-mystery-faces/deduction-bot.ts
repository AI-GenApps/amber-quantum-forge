import type { Rng } from "@web-games/kit";
import type { Bot, LevelTable } from "../../bot/types";
import { yesCount } from "./deduction-rules";
import type { DeductionAction, DeductionRoster, DeductionView } from "./deduction-types";

export interface DeductionLevel {
  /** Chance (0 to 1) of asking a random unasked question, even a useless one. */
  readonly randomQuestion: number;
  /** The bot guesses once this many candidates or fewer are left. */
  readonly guessAt: number;
  /** How a question is scored: closest to an even split, or the smallest worst case. */
  readonly style: "half" | "worst-case";
}

export const DEFAULT_DEDUCTION_LEVELS: LevelTable<DeductionLevel> = {
  1: { randomQuestion: 0.4, guessAt: 3, style: "half" },
  2: { randomQuestion: 0, guessAt: 1, style: "half" },
  3: { randomQuestion: 0, guessAt: 1, style: "worst-case" },
};

/** Steps a turn-based bot waits per level: 1.1 s, 0.9 s and 0.7 s. */
export const DEDUCTION_THINK_TICKS: LevelTable<number> = { 1: 66, 2: 54, 3: 42 };

const guessOf = (view: DeductionView, rng: Rng): DeductionAction => ({
  kind: "guess",
  face: rng.pick(view.candidates),
});

/**
 * The questions that tell the candidates apart (some yes and some no), each with how many say
 * yes. Questions that every candidate answers alike teach nothing and are left out.
 */
const useful = <F>(
  roster: DeductionRoster<F>,
  view: DeductionView,
): { question: number; yes: number }[] => {
  const asked = new Set(view.asked.map((e) => e.question));
  const n = view.candidates.length;
  return roster.questions
    .map((_, question) => ({ question, yes: yesCount(roster, question, view.candidates) }))
    .filter((q) => !asked.has(q.question) && q.yes > 0 && q.yes < n);
};

/** The questions with the lowest `cost`, in menu order. */
const cheapest = (
  options: readonly { question: number; yes: number }[],
  cost: (yes: number) => number,
): number[] => {
  const best = Math.min(...options.map((o) => cost(o.yes)));
  return options.filter((o) => cost(o.yes) === best).map((o) => o.question);
};

/**
 * The bot for a hidden-face deduction game, written against the `Bot` interface. It picks its
 * own secret at random and reads only its own view: the candidates left by its own answers.
 * Easy often asks at random and guesses early; medium asks the most even split; hard minimises
 * the worst case. Questions and guesses are the same actions a player submits.
 */
export const createDeductionBot = <F>(
  roster: DeductionRoster<F>,
  levels: LevelTable<DeductionLevel> = DEFAULT_DEDUCTION_LEVELS,
): Bot<DeductionView, DeductionAction | null> => ({
  pick(view, rng, level) {
    if (view.phase === "over" || view.turn !== view.you) return null;
    if (view.phase === "pick") return { kind: "pick", face: rng.int(roster.items.length) };
    if (view.phase === "answered") return { kind: "done" };
    if (view.candidates.length === 0) throw new Error("deduction bot: no candidate left");
    const setting = levels[level];
    const n = view.candidates.length;
    if (n <= setting.guessAt) return guessOf(view, rng);
    if (setting.randomQuestion > 0 && rng.chance(setting.randomQuestion)) {
      const used = new Set(view.asked.map((e) => e.question));
      const unasked = roster.questions.map((_, q) => q).filter((q) => !used.has(q));
      if (unasked.length > 0) return { kind: "ask", question: rng.pick(unasked) };
    }
    const options = useful(roster, view);
    if (options.length === 0) return guessOf(view, rng);
    const cost =
      setting.style === "half"
        ? (yes: number) => Math.abs(yes - n / 2)
        : (yes: number) => Math.max(yes, n - yes);
    return { kind: "ask", question: rng.pick(cheapest(options, cost)) };
  },
});
