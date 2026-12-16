import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { type Expression, generateQuestion, type Question } from "./questions";

/** Points that win the match. */
export const TARGET_POINTS = 10;
/** Steps a question stays open before it is dropped: 8 seconds. */
export const OPEN_TICKS = 480;
/** Steps the result of a question stays on screen: 0.8 seconds. */
export const REVEAL_TICKS = 48;
/**
 * Questions asked before the match is settled on points if nobody has reached 10 (only possible
 * when both seats let many questions time out), so a match always ends.
 */
export const MAX_QUESTIONS = 40;

/** Core action: tap one of the three answer pills. */
export interface MathAction {
  readonly answer: number;
}

export type MathPhase = "open" | "reveal";

/** How the question that just closed was settled. */
export interface Reveal {
  /** The seat that answered first, or null when the question timed out. */
  readonly seat: Seat | null;
  /** The option that seat tapped, or null on a timeout. */
  readonly pick: number | null;
  /** The index of the true answer. */
  readonly correct: number;
  /** The seat that got the point, or null when nobody did. */
  readonly award: Seat | null;
}

export interface MathState {
  readonly tick: number;
  readonly scores: PerSeat<number>;
  /** 1-based number of the current question. */
  readonly index: number;
  readonly question: Question;
  readonly phase: MathPhase;
  /** Steps left in the current phase. */
  readonly timer: number;
  readonly reveal: Reveal | null;
  /** The match winner once decided; "draw" only when the question cap ends level. */
  readonly winner: Seat | "draw" | null;
}

/** What a seat may see. The true answer is not in it until the question closes. */
export interface MathView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: MathPhase;
  readonly index: number;
  readonly expression: Expression;
  readonly text: string;
  readonly options: readonly [number, number, number];
  readonly scores: PerSeat<number>;
  readonly target: number;
  /** Steps left to answer (0 while the result shows). */
  readonly timeLeft: number;
  readonly timeTotal: number;
  readonly reveal: Reveal | null;
  readonly winner: Seat | "draw" | null;
}

export const initMath = (rng: Rng): MathState => ({
  tick: 0,
  scores: { p1: 0, p2: 0 },
  index: 1,
  question: generateQuestion(1, rng),
  phase: "open",
  timer: OPEN_TICKS,
  reveal: null,
  winner: null,
});

export const isLegalAnswer = (state: MathState, _seat: Seat, action: MathAction): boolean =>
  state.phase === "open" &&
  state.winner === null &&
  typeof action?.answer === "number" &&
  Number.isInteger(action.answer) &&
  action.answer >= 0 &&
  action.answer <= 2;

/** Who wins once a question is settled: the first to 10, else the leader after the question cap. */
const settle = (scores: PerSeat<number>, index: number): Seat | "draw" | null => {
  if (scores.p1 >= TARGET_POINTS) return "p1";
  if (scores.p2 >= TARGET_POINTS) return "p2";
  if (index < MAX_QUESTIONS) return null;
  return scores.p1 === scores.p2 ? "draw" : scores.p1 > scores.p2 ? "p1" : "p2";
};

const close = (state: MathState, reveal: Reveal): MathState => {
  const scores =
    reveal.award === null
      ? state.scores
      : { ...state.scores, [reveal.award]: state.scores[reveal.award] + 1 };
  return {
    ...state,
    scores,
    phase: "reveal",
    timer: REVEAL_TICKS,
    reveal,
    winner: settle(scores, state.index),
  };
};

/**
 * The first answer closes the question: a right answer scores for that seat, a wrong one scores
 * for the rival. Later answers are illegal (the question is closed), so same-step ties go to the
 * seat the runner accepted first.
 */
export const applyAnswer = (state: MathState, seat: Seat, action: MathAction): MathState => {
  if (!isLegalAnswer(state, seat, action)) {
    throw new Error(`quick math: ${seat} cannot answer ${String(action?.answer)} now`);
  }
  const right = action.answer === state.question.correct;
  return close(state, {
    seat,
    pick: action.answer,
    correct: state.question.correct,
    award: right ? seat : otherSeat(seat),
  });
};

/** One step: counts the open question down (a timeout scores nothing) and deals the next one. */
export const stepMath = (state: MathState, rng: Rng): MathState => {
  const ticked = { ...state, tick: state.tick + 1 };
  if (state.winner !== null) return ticked;
  const timer = state.timer - 1;
  if (state.phase === "open") {
    if (timer > 0) return { ...ticked, timer };
    return close(ticked, { seat: null, pick: null, correct: state.question.correct, award: null });
  }
  if (timer > 0) return { ...ticked, timer };
  const index = state.index + 1;
  return {
    ...ticked,
    index,
    question: generateQuestion(index, rng),
    phase: "open",
    timer: OPEN_TICKS,
    reveal: null,
  };
};

export const outcomeOf = (state: MathState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const viewOf = (state: MathState, seat: Seat): MathView => {
  const { a, op, b, options } = state.question;
  const expression = { a, op, b };
  return {
    you: seat,
    tick: state.tick,
    phase: state.phase,
    index: state.index,
    expression,
    text: `${a} ${op} ${b}`,
    options,
    scores: state.scores,
    target: TARGET_POINTS,
    timeLeft: state.phase === "open" ? state.timer : 0,
    timeTotal: OPEN_TICKS,
    reveal: state.reveal,
    winner: state.winner,
  };
};
