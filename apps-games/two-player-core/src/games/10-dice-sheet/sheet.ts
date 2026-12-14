import { faceCounts, longestRun, maxOfAKind, sumDice } from "../../kits/card";

/** One row of a dice scoresheet: its name, how many points the dice score in it, and its "par". */
export interface RowDef {
  readonly key: string;
  readonly name: string;
  /** Points the five dice score in this row (0 when they do not make it). */
  readonly score: (dice: readonly number[]) => number;
  /** What a typical entry is worth; the bot subtracts it so a small score in a big row looks bad. */
  readonly par: number;
}

/** The upper-section bonus: `points` extra when the rows in `rows` add up to `threshold` or more. */
export interface BonusDef {
  /** Indices (into the row list) of the rows that count; row i scores the face `i + 1`. */
  readonly rows: readonly number[];
  readonly threshold: number;
  readonly points: number;
}

/** Everything that makes one dice-sheet game different from another: data, not code. */
export interface SheetConfig {
  readonly id: string;
  readonly rows: readonly RowDef[];
  readonly bonus: BonusDef | null;
}

export const DICE_COUNT = 5;
export const ROLLS_PER_TURN = 3;

const upper = (face: number, name: string): RowDef => ({
  key: name.toLowerCase(),
  name,
  par: face * 3,
  score: (dice) => dice.filter((d) => d === face).length * face,
});

export const kindRow = (key: string, name: string, size: number, par: number): RowDef => ({
  key,
  name,
  par,
  score: (dice) => (maxOfAKind(dice) >= size ? sumDice(dice) : 0),
});

/** Three of one face and two of another. Five of a kind is not a full house. */
export const isFullHouse = (dice: readonly number[]): boolean => {
  const counts = faceCounts(dice).filter((c) => c > 0);
  return counts.length === 2 && counts.includes(3) && counts.includes(2);
};

export const isFiveOfAKind = (dice: readonly number[]): boolean => maxOfAKind(dice) === DICE_COUNT;

/** Five different faces. */
export const isAllDifferent = (dice: readonly number[]): boolean =>
  faceCounts(dice).filter((c) => c > 0).length === DICE_COUNT;

/** A row worth a fixed number of points when `test` holds. */
export const fixedRow = (
  key: string,
  name: string,
  points: number,
  par: number,
  test: (dice: readonly number[]) => boolean,
): RowDef => ({ key, name, par, score: (dice) => (test(dice) ? points : 0) });

export const FACE_NAMES = ["Ones", "Twos", "Threes", "Fours", "Fives", "Sixes"] as const;

export const upperRows = (): RowDef[] => FACE_NAMES.map((name, i) => upper(i + 1, name));

/** Game 10: thirteen rows, upper bonus of 35 for 63 or more. */
export const CLASSIC_SHEET: SheetConfig = {
  id: "classic",
  rows: [
    ...upperRows(),
    kindRow("three-kind", "Three of a kind", 3, 22),
    kindRow("four-kind", "Four of a kind", 4, 20),
    fixedRow("full-house", "Full house", 25, 15, isFullHouse),
    fixedRow("small-run", "Small run", 30, 15, (d) => longestRun(d) >= 4),
    fixedRow("large-run", "Large run", 40, 20, (d) => longestRun(d) >= 5),
    fixedRow("five-kind", "Five of a kind", 50, 25, isFiveOfAKind),
    { key: "chance", name: "Chance", par: 22, score: sumDice },
  ],
  bonus: { rows: [0, 1, 2, 3, 4, 5], threshold: 63, points: 35 },
};

export const scoreRow = (config: SheetConfig, row: number, dice: readonly number[]): number => {
  const def = config.rows[row];
  if (!def) throw new RangeError(`${config.id}: no row ${row}`);
  return def.score(dice);
};

/** Sum of the bonus rows that are filled. */
export const bonusSubtotal = (config: SheetConfig, entries: readonly (number | null)[]): number =>
  (config.bonus?.rows ?? []).reduce((sum, row) => sum + (entries[row] ?? 0), 0);

export const bonusEarned = (config: SheetConfig, entries: readonly (number | null)[]): number =>
  config.bonus && bonusSubtotal(config, entries) >= config.bonus.threshold
    ? config.bonus.points
    : 0;

/** Rows plus bonus. */
export const sheetScore = (config: SheetConfig, entries: readonly (number | null)[]): number =>
  entries.reduce<number>((sum, value) => sum + (value ?? 0), 0) + bonusEarned(config, entries);
