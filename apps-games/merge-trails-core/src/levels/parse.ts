import { EMPTY, ICE, KEY, LOCK, MAX_TIER, STONE } from "../types";

/**
 * Level maps are written as rows of characters so a level can be read at a glance:
 * `.` empty, `#` stone, `*` ice, `L` lock, `K` key tile, `1`..`9` tier 1 to 9, `a` `b` `c` tier 10 to 12.
 */
const SPECIAL: Readonly<Record<string, number>> = {
  ".": EMPTY,
  "#": STONE,
  "*": ICE,
  L: LOCK,
  K: KEY,
};
const TIER_DIGITS = "123456789abc";

export const charToCell = (char: string): number => {
  const special = SPECIAL[char];
  if (special !== undefined) return special;
  const tier = TIER_DIGITS.indexOf(char);
  if (tier < 0) throw new RangeError(`unknown map character "${char}"`);
  return tier + 1;
};

export const cellToChar = (cell: number): string => {
  for (const [char, value] of Object.entries(SPECIAL)) if (value === cell) return char;
  if (cell >= 1 && cell <= MAX_TIER) return TIER_DIGITS[cell - 1] as string;
  throw new RangeError(`unknown cell ${cell}`);
};

/** The cell codes of a map; throws `RangeError` unless it is a square of `size` rows. */
export const parseRows = (rows: readonly string[], size: number): number[] => {
  if (rows.length !== size) throw new RangeError(`expected ${size} rows, got ${rows.length}`);
  const cells: number[] = [];
  for (const row of rows) {
    if (row.length !== size) throw new RangeError(`row "${row}" is not ${size} wide`);
    for (const char of row) cells.push(charToCell(char));
  }
  return cells;
};

export const rowsOf = (cells: readonly number[], size: number): string[] =>
  Array.from({ length: size }, (_, r) =>
    cells
      .slice(r * size, r * size + size)
      .map(cellToChar)
      .join(""),
  );
