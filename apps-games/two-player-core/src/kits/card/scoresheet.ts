/**
 * A scoresheet: a fixed list of rows, each filled once with a number. Games supply the row names
 * and the scoring rule for each; the sheet only keeps the rule "one entry per row".
 */
export interface Scoresheet<K extends string> {
  readonly rows: readonly K[];
  readonly entries: Readonly<Partial<Record<K, number>>>;
}

export const createSheet = <K extends string>(rows: readonly K[]): Scoresheet<K> => {
  if (rows.length === 0 || new Set(rows).size !== rows.length) {
    throw new Error("createSheet: rows must be a non-empty list of distinct names");
  }
  return { rows, entries: {} as Partial<Record<K, number>> };
};

export const isFilled = <K extends string>(sheet: Scoresheet<K>, row: K): boolean =>
  sheet.entries[row] !== undefined;

export const openRows = <K extends string>(sheet: Scoresheet<K>): K[] =>
  sheet.rows.filter((row) => !isFilled(sheet, row));

export const isComplete = <K extends string>(sheet: Scoresheet<K>): boolean =>
  openRows(sheet).length === 0;

/** Writes `value` into `row`. Throws for an unknown or already filled row. */
export const fillRow = <K extends string>(
  sheet: Scoresheet<K>,
  row: K,
  value: number,
): Scoresheet<K> => {
  if (!sheet.rows.includes(row)) throw new Error(`fillRow: no row "${row}" on this sheet`);
  if (isFilled(sheet, row)) throw new Error(`fillRow: row "${row}" is already filled`);
  return { rows: sheet.rows, entries: { ...sheet.entries, [row]: value } };
};

/** Sum of the filled rows, plus `bonus(entries)` when given (an upper-section bonus, say). */
export const sheetTotal = <K extends string>(
  sheet: Scoresheet<K>,
  bonus?: (entries: Readonly<Partial<Record<K, number>>>) => number,
): number =>
  sheet.rows.reduce((sum, row) => sum + (sheet.entries[row] ?? 0), 0) +
  (bonus ? bonus(sheet.entries) : 0);
