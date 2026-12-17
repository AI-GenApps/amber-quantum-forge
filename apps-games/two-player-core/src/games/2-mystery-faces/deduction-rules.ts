import type { PerSeat, Seat } from "../../match/seats";
import { otherSeat, SEATS } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import type {
  DeductionAction,
  DeductionRoster,
  DeductionState,
  DeductionView,
  Exchange,
} from "./deduction-types";

const isIndex = (value: unknown, length: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < length;

/** How many items a question answers "yes" for, among `among` (default the whole roster). */
export const yesCount = <F>(
  roster: DeductionRoster<F>,
  question: number,
  among: readonly number[],
): number => {
  const test = (roster.questions[question] as DeductionRoster<F>["questions"][number]).test;
  return among.filter((id) => test(roster.items[id] as F)).length;
};

/** The items that agree with every answer in `exchanges`. */
export const candidatesAfter = <F>(
  roster: DeductionRoster<F>,
  exchanges: readonly Exchange[],
): number[] =>
  roster.items
    .map((_, id) => id)
    .filter((id) =>
      exchanges.every(
        (e) => (roster.questions[e.question]?.test(roster.items[id] as F) ?? false) === e.answer,
      ),
    );

/** Every question must split the roster, so none is useless: returns the problem or null. */
export const rosterError = <F>(
  roster: DeductionRoster<F>,
  minSplit: number,
  maxSplit: number,
): string | null => {
  const all = roster.items.map((_, id) => id);
  for (const [index, question] of roster.questions.entries()) {
    const yes = yesCount(roster, index, all);
    if (yes < minSplit || yes > maxSplit) {
      return `question ${index} (${question.label}) says yes to ${yes} of ${all.length}`;
    }
  }
  return null;
};

/** The rules of one deduction game for one roster, as plain functions over `DeductionState`. */
export interface DeductionRules {
  init(context: InitContext): DeductionState;
  actionError(state: DeductionState, seat: Seat, action: DeductionAction): string | null;
  isLegal(state: DeductionState, seat: Seat, action: DeductionAction): boolean;
  apply(state: DeductionState, seat: Seat, action: DeductionAction): DeductionState;
  legalActions(state: DeductionState, seat: Seat): readonly DeductionAction[];
  actor(state: DeductionState): Seat | null;
  outcome(state: DeductionState): RoundOutcome | null;
  score(state: DeductionState): PerSeat<number>;
  view(state: DeductionState, seat: Seat): DeductionView;
  /** Items the seat's own answers have not ruled out. */
  candidates(state: DeductionState, seat: Seat): number[];
}

export const createDeductionRules = <F>(roster: DeductionRoster<F>): DeductionRules => {
  const count = roster.items.length;
  if (count < 2) throw new Error("deduction roster needs at least two items");
  if (roster.questions.length < 1) throw new Error("deduction roster needs at least one question");

  const candidates = (state: DeductionState, seat: Seat): number[] =>
    candidatesAfter(roster, state.asked[seat]);

  const actionError = (
    state: DeductionState,
    seat: Seat,
    action: DeductionAction,
  ): string | null => {
    if (state.phase === "over") return "the round is over";
    if (seat !== state.turn) return "it is not this seat's turn";
    switch (action.kind) {
      case "pick":
        if (state.phase !== "pick") return "the secret is already picked";
        return isIndex(action.face, count) ? null : "that is not an item of the roster";
      case "ask":
        if (state.phase !== "ask") return "a question can only be asked on an asking turn";
        if (!isIndex(action.question, roster.questions.length)) return "no such question";
        return state.asked[seat].some((e) => e.question === action.question)
          ? "that question was already asked"
          : null;
      case "guess":
        if (state.phase !== "ask") return "a guess can only be made on an asking turn";
        return isIndex(action.face, count) ? null : "that is not an item of the roster";
      case "done":
        return state.phase === "answered" ? null : "there is no answer to close";
      default:
        return "unknown action";
    }
  };

  return {
    init: ({ rng, firstSeat }) => ({
      firstSeat,
      turn: firstSeat,
      phase: "pick",
      layout: rng.shuffle(roster.items.map((_, id) => id)),
      secrets: { p1: null, p2: null },
      asked: { p1: [], p2: [] },
      guess: null,
      winner: null,
    }),
    actionError,
    isLegal: (state, seat, action) => actionError(state, seat, action) === null,
    apply(state, seat, action) {
      const error = actionError(state, seat, action);
      if (error !== null) throw new Error(`deduction: ${error}`);
      const rival = otherSeat(seat);
      switch (action.kind) {
        case "pick": {
          const secrets = { ...state.secrets, [seat]: action.face };
          if (seat === state.firstSeat) return { ...state, secrets, turn: rival };
          return { ...state, secrets, turn: state.firstSeat, phase: "ask" };
        }
        case "ask": {
          const secret = state.secrets[rival] as number;
          const answer = (
            roster.questions[action.question] as DeductionRoster<F>["questions"][0]
          ).test(roster.items[secret] as F);
          const exchange: Exchange = { question: action.question, answer };
          const asked = { ...state.asked, [seat]: [...state.asked[seat], exchange] };
          return { ...state, asked, phase: "answered" };
        }
        case "guess": {
          const right = state.secrets[rival] === action.face;
          return {
            ...state,
            phase: "over",
            guess: { seat, face: action.face },
            winner: right ? seat : rival,
          };
        }
        default:
          return { ...state, turn: rival, phase: "ask" };
      }
    },
    legalActions(state, seat) {
      if (state.phase === "over" || seat !== state.turn) return [];
      if (state.phase === "pick") {
        return roster.items.map((_, face): DeductionAction => ({ kind: "pick", face }));
      }
      if (state.phase === "answered") return [{ kind: "done" }];
      const used = new Set(state.asked[seat].map((e) => e.question));
      const questions = roster.questions
        .map((_, question): DeductionAction => ({ kind: "ask", question }))
        .filter((a) => a.kind === "ask" && !used.has(a.question));
      const guesses = candidates(state, seat).map(
        (face): DeductionAction => ({ kind: "guess", face }),
      );
      return [...questions, ...guesses];
    },
    actor: (state) => (state.phase === "over" ? null : state.turn),
    outcome: (state) => (state.winner === null ? null : { winner: state.winner }),
    score: (state) => ({
      p1: state.winner === "p1" ? 1 : 0,
      p2: state.winner === "p2" ? 1 : 0,
    }),
    candidates,
    view(state, seat) {
      const rival = otherSeat(seat);
      const over = state.phase === "over";
      const secrets = state.secrets;
      return {
        you: seat,
        firstSeat: state.firstSeat,
        turn: state.turn,
        phase: state.phase,
        layout: state.layout,
        secret: secrets[seat],
        rivalPicked: secrets[rival] !== null,
        asked: state.asked[seat],
        askedOfMe: state.asked[rival],
        candidates: candidates(state, seat),
        guess: state.guess,
        winner: state.winner,
        reveal:
          over && SEATS.every((s) => secrets[s] !== null)
            ? { p1: secrets.p1 as number, p2: secrets.p2 as number }
            : null,
      };
    },
  };
};
