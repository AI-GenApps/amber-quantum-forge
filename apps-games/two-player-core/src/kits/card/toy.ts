import { createHeuristicBot } from "../../bot/heuristic";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { GameCore, InitContext, RoundOutcome, StepContext } from "../../match/types";
import { cardsLeft, createDeck, type Deck, discardCards, drawCards } from "./deck";
import {
  type DiceHand,
  faceCounts,
  hasRolled,
  longestRun,
  rollHand,
  startHand,
  sumDice,
  toggleHold,
} from "./dice";
import { createPipCards, type PipCard } from "./pips";
import {
  createSheet,
  fillRow,
  isComplete,
  openRows,
  type Scoresheet,
  sheetTotal,
} from "./scoresheet";

/**
 * "Dice Dash": the demo game for the card and dice kit. Each turn a seat rolls five dice up to
 * three times, holding some between rolls, then writes the result into one open row of its
 * scoresheet and draws two cards from the shared deck, keeping the higher rank as a bonus. A seat
 * with every row filled is done; the higher total wins. It uses the seeded deck, the dice roller,
 * the scoresheet and a heuristic bot, and hides the deck order from both seats.
 */
export const DASH_ROWS = ["pair", "triple", "run", "sum", "sixes"] as const;
export type DashRow = (typeof DASH_ROWS)[number];

export const DASH_ROW_NAMES: Readonly<Record<DashRow, string>> = {
  pair: "Pair",
  triple: "Triple",
  run: "Run of 4",
  sum: "Sum",
  sixes: "Sixes",
};

export type DashAction =
  | { readonly type: "roll" }
  | { readonly type: "hold"; readonly index: number }
  | { readonly type: "score"; readonly row: DashRow };

export type DashSheet = Scoresheet<DashRow>;

/** What both seats can see. The deck order is not part of it. */
export interface DashPublic {
  readonly turn: Seat;
  readonly hand: DiceHand;
  readonly sheets: PerSeat<DashSheet>;
  readonly bonus: PerSeat<number>;
  readonly cardsLeft: number;
}

export interface DashState extends Omit<DashPublic, "cardsLeft"> {
  readonly deck: Deck<PipCard>;
}

export interface DashView extends DashPublic {
  readonly you: Seat;
}

export const DASH_DICE = 5;
export const DASH_ROLLS = 3;
export const DASH_RANKS = 3;
export const DASH_DRAW = 2;

const highest = (counts: readonly number[], atLeast: number): number => {
  for (let face = counts.length; face >= 1; face -= 1) {
    if ((counts[face - 1] ?? 0) >= atLeast) return face;
  }
  return 0;
};

/** Points a set of dice earns in a row. */
export const dashScore = (row: DashRow, values: readonly number[]): number => {
  const counts = faceCounts(values);
  switch (row) {
    case "pair":
      return highest(counts, 2) * 2;
    case "triple":
      return highest(counts, 3) * 3;
    case "run":
      return longestRun(values) >= 4 ? 20 : 0;
    case "sum":
      return sumDice(values);
    case "sixes":
      return (counts[5] ?? 0) * 6;
  }
};

export const dashTotal = (state: Pick<DashState, "sheets" | "bonus">, seat: Seat): number =>
  sheetTotal(state.sheets[seat]) + state.bonus[seat];

const finished = (state: Pick<DashState, "sheets">): boolean =>
  isComplete(state.sheets.p1) && isComplete(state.sheets.p2);

/** Every action open to the seat to move; the same list feeds the rules and the bot. */
export const dashActions = (state: Pick<DashPublic, "turn" | "hand" | "sheets">): DashAction[] => {
  if (finished(state)) return [];
  const { hand } = state;
  const actions: DashAction[] = [];
  if (hand.rollsLeft > 0) actions.push({ type: "roll" });
  if (hasRolled(hand)) {
    if (hand.rollsLeft > 0) {
      hand.values.forEach((_, index) => void actions.push({ type: "hold", index }));
    }
    for (const row of openRows(state.sheets[state.turn])) actions.push({ type: "score", row });
  }
  return actions;
};

const actionKey = (action: DashAction): string => JSON.stringify(action);

/** Typical score per row, for the bot's "is this worth taking" judgement. */
const EXPECTED: Readonly<Record<DashRow, number>> = {
  pair: 7,
  triple: 4,
  run: 7,
  sum: 18,
  sixes: 6,
};

/** Dice worth keeping: the faces that already pair up, else the sixes. */
const wantedHolds = (values: readonly number[]): boolean[] => {
  const counts = faceCounts(values);
  const paired = values.map((v) => (counts[v - 1] ?? 0) >= 2);
  return paired.some(Boolean) ? paired : values.map((v) => v === 6);
};

const dashBot = createHeuristicBot<DashView, DashAction>({
  candidates: (view) => {
    const wanted = wantedHolds(view.hand.values);
    // Holds are toggles, so offer only the ones that move a die toward the wanted state. That
    // keeps the bot from flipping the same die back and forth.
    return dashActions(view).filter(
      (a) => a.type !== "hold" || view.hand.held[a.index] !== wanted[a.index],
    );
  },
  score: (view, action) => {
    if (action.type === "hold") return 9;
    if (action.type === "roll") return hasRolled(view.hand) ? 6 : 100;
    return dashScore(action.row, view.hand.values) - EXPECTED[action.row] + 6;
  },
});

const outcomeOf = (state: DashState): RoundOutcome | null => {
  if (!finished(state)) return null;
  const a = dashTotal(state, "p1");
  const b = dashTotal(state, "p2");
  return { winner: a === b ? "draw" : a > b ? "p1" : "p2" };
};

export const dashCore: GameCore<DashState, DashAction, DashView> = {
  id: "9102-card-dice-dash",
  kind: "turn",
  match: { pointsToWin: 2, countdownTicks: 6, roundEndTicks: 6 },
  bot: dashBot,
  init: ({ rng, firstSeat }: InitContext): DashState => ({
    turn: firstSeat,
    hand: startHand(DASH_DICE, DASH_ROLLS),
    sheets: { p1: createSheet(DASH_ROWS), p2: createSheet(DASH_ROWS) },
    bonus: { p1: 0, p2: 0 },
    deck: createDeck(createPipCards(DASH_RANKS), rng),
  }),
  actor: (state) => (finished(state) ? null : state.turn),
  isLegal: (state, seat, action) =>
    state.turn === seat && dashActions(state).some((a) => actionKey(a) === actionKey(action)),
  apply: (state, seat, action, { rng }: StepContext): DashState => {
    switch (action.type) {
      case "roll":
        return { ...state, hand: rollHand(state.hand, rng) };
      case "hold":
        return { ...state, hand: toggleHold(state.hand, action.index) };
      case "score": {
        const sheet = fillRow(
          state.sheets[seat],
          action.row,
          dashScore(action.row, state.hand.values),
        );
        const drawn = drawCards(state.deck, DASH_DRAW, rng);
        const bonus = Math.max(0, ...drawn.cards.map((c) => c.rank));
        return {
          turn: otherSeat(seat),
          hand: startHand(DASH_DICE, DASH_ROLLS),
          sheets: { ...state.sheets, [seat]: sheet },
          bonus: { ...state.bonus, [seat]: state.bonus[seat] + bonus },
          deck: discardCards(drawn.deck, drawn.cards),
        };
      }
    }
  },
  legalActions: (state, seat) => (state.turn === seat ? dashActions(state) : []),
  outcome: outcomeOf,
  score: (state) => ({ p1: dashTotal(state, "p1"), p2: dashTotal(state, "p2") }),
  view: (state, seat): DashView => ({
    turn: state.turn,
    hand: state.hand,
    sheets: state.sheets,
    bonus: state.bonus,
    cardsLeft: cardsLeft(state.deck),
    you: seat,
  }),
};
