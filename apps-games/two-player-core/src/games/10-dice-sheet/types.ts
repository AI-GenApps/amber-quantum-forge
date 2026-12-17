import type { DiceHand, Scoresheet } from "../../kits/card";
import type { PerSeat, Seat } from "../../match/seats";

/** What a seat submits: roll the free dice, toggle a die's held flag, or write the dice in a row. */
export type DiceAction =
  | { readonly type: "roll" }
  | { readonly type: "hold"; readonly die: number }
  | { readonly type: "score"; readonly row: number };

export interface DiceState {
  /** The sheet the rows come from; fixed for the round. */
  readonly sheetId: string;
  readonly hand: DiceHand;
  /** The seat on turn, or null once both sheets are full. */
  readonly turn: Seat | null;
  readonly sheets: PerSeat<Scoresheet<string>>;
  /** Turns taken so far, both seats counted. */
  readonly turnNo: number;
}

/** One seat's sheet as the view shows it: a number per filled row, null for an open row. */
export type SheetEntries = readonly (number | null)[];

/** Public: both sheets, the dice and the roll state. Nothing is hidden in a dice-sheet game. */
export interface DiceView {
  readonly you: Seat;
  readonly sheetId: string;
  readonly turn: Seat | null;
  readonly dice: readonly number[];
  readonly held: readonly boolean[];
  readonly rollsLeft: number;
  /** True once the seat on turn has rolled this turn. */
  readonly rolled: boolean;
  readonly sheets: PerSeat<SheetEntries>;
  /** Rows plus bonus, per seat. */
  readonly totals: PerSeat<number>;
  /** Sum of the bonus rows per seat (the "n/63" counter); 0 for a sheet without a bonus. */
  readonly upper: PerSeat<number>;
  /** Points the current dice would score in each row of `you` (null when the row is filled or nothing is rolled). */
  readonly preview: SheetEntries;
  /** Turns taken so far, both seats counted. */
  readonly turnNo: number;
}
