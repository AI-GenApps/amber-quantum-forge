import {
  createSheet,
  fillRow,
  hasRolled,
  isComplete,
  isFilled,
  rollHand,
  type Scoresheet,
  sheetTotal,
  startHand,
  toggleHold,
} from "../../kits/card";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import {
  bonusEarned,
  bonusSubtotal,
  DICE_COUNT,
  ROLLS_PER_TURN,
  type SheetConfig,
  scoreRow,
} from "./sheet";
import type { DiceAction, DiceState, DiceView, SheetEntries } from "./types";

/** The rules of one dice-sheet game as plain functions over a sheet config. */
export interface DiceRules {
  init(context: InitContext): DiceState;
  isLegal(state: DiceState, seat: Seat, action: DiceAction): boolean;
  apply(state: DiceState, seat: Seat, action: DiceAction, context: StepContext): DiceState;
  legalActions(state: DiceState, seat: Seat): readonly DiceAction[];
  outcome(state: DiceState): RoundOutcome | null;
  totals(state: DiceState): PerSeat<number>;
  view(state: DiceState, seat: Seat): DiceView;
}

const entriesOf = (config: SheetConfig, sheet: Scoresheet<string>): SheetEntries =>
  config.rows.map((row) => sheet.entries[row.key] ?? null);

export const createDiceRules = (config: SheetConfig): DiceRules => {
  const keyOf = (row: number): string => {
    const def = config.rows[row];
    if (!def) throw new RangeError(`${config.id}: no row ${row}`);
    return def.key;
  };
  const isRowIndex = (row: unknown): row is number =>
    Number.isInteger(row) && (row as number) >= 0 && (row as number) < config.rows.length;
  const newSheet = (): Scoresheet<string> => createSheet(config.rows.map((row) => row.key));

  const totals = (state: DiceState): PerSeat<number> => ({
    p1: sheetScore(state.sheets.p1),
    p2: sheetScore(state.sheets.p2),
  });
  const sheetScore = (sheet: Scoresheet<string>): number =>
    sheetTotal(sheet, () => bonusEarned(config, entriesOf(config, sheet)));

  const isLegal = (state: DiceState, seat: Seat, action: DiceAction): boolean => {
    if (state.turn !== seat) return false;
    const { hand } = state;
    switch (action.type) {
      case "roll":
        return hand.rollsLeft > 0;
      case "hold":
        return (
          hasRolled(hand) &&
          hand.rollsLeft > 0 &&
          Number.isInteger(action.die) &&
          action.die >= 0 &&
          action.die < DICE_COUNT
        );
      case "score":
        return (
          hasRolled(hand) &&
          isRowIndex(action.row) &&
          !isFilled(state.sheets[seat], keyOf(action.row))
        );
      default:
        return false;
    }
  };

  const endTurn = (state: DiceState, seat: Seat, sheet: Scoresheet<string>): DiceState => {
    const sheets = { ...state.sheets, [seat]: sheet } as PerSeat<Scoresheet<string>>;
    const done = isComplete(sheets.p1) && isComplete(sheets.p2);
    return {
      ...state,
      sheets,
      turn: done ? null : otherSeat(seat),
      hand: startHand(DICE_COUNT, ROLLS_PER_TURN),
      turnNo: state.turnNo + 1,
    };
  };

  const apply = (
    state: DiceState,
    seat: Seat,
    action: DiceAction,
    context: StepContext,
  ): DiceState => {
    if (!isLegal(state, seat, action)) {
      throw new Error(`${config.id}: ${seat} cannot play ${JSON.stringify(action)} now`);
    }
    switch (action.type) {
      case "roll":
        return { ...state, hand: rollHand(state.hand, context.rng) };
      case "hold":
        return { ...state, hand: toggleHold(state.hand, action.die) };
      default: {
        const key = keyOf(action.row);
        const points = scoreRow(config, action.row, state.hand.values);
        return endTurn(state, seat, fillRow(state.sheets[seat], key, points));
      }
    }
  };

  const legalActions = (state: DiceState, seat: Seat): readonly DiceAction[] => {
    if (state.turn !== seat) return [];
    const actions: DiceAction[] = [];
    const { hand } = state;
    if (hand.rollsLeft > 0) actions.push({ type: "roll" });
    if (hasRolled(hand)) {
      if (hand.rollsLeft > 0) {
        for (let die = 0; die < DICE_COUNT; die += 1) actions.push({ type: "hold", die });
      }
      config.rows.forEach((row, index) => {
        if (!isFilled(state.sheets[seat], row.key)) actions.push({ type: "score", row: index });
      });
    }
    return actions;
  };

  const outcome = (state: DiceState): RoundOutcome | null => {
    if (state.turn !== null) return null;
    const sums = totals(state);
    if (sums.p1 === sums.p2) return { winner: "draw" };
    return { winner: sums.p1 > sums.p2 ? "p1" : "p2" };
  };

  const view = (state: DiceState, seat: Seat): DiceView => {
    const sheets = {
      p1: entriesOf(config, state.sheets.p1),
      p2: entriesOf(config, state.sheets.p2),
    };
    const rolled = hasRolled(state.hand);
    const preview = config.rows.map((_, row) =>
      rolled && sheets[seat][row] === null ? scoreRow(config, row, state.hand.values) : null,
    );
    return {
      you: seat,
      sheetId: state.sheetId,
      turn: state.turn,
      dice: state.hand.values,
      held: state.hand.held,
      rollsLeft: state.hand.rollsLeft,
      rolled,
      sheets,
      totals: totals(state),
      upper: { p1: bonusSubtotal(config, sheets.p1), p2: bonusSubtotal(config, sheets.p2) },
      preview,
      turnNo: state.turnNo,
    };
  };

  const init = (context: InitContext): DiceState => ({
    sheetId: config.id,
    hand: startHand(DICE_COUNT, ROLLS_PER_TURN),
    turn: context.firstSeat,
    sheets: { p1: newSheet(), p2: newSheet() },
    turnNo: 0,
  });

  return { init, isLegal, apply, legalActions, outcome, totals, view };
};
