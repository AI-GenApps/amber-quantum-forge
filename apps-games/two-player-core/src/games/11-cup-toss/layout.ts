import { CUP_MOUTH, CUPS_PER_SEAT, LAST_CUP } from "./constants";
import type { Cup } from "./types";

const MID = 50;
const GAP = CUP_MOUTH * 2;
/** Rows of the pyramid from the front (nearest the thrower) to the back, 14 units apart. */
const ROWS: readonly (readonly [y: number, count: number])[] = [
  [62, 1],
  [48, 2],
  [34, 3],
];
/** Three cups moved into a tight triangle (1 and 2). */
const TRIANGLE: readonly (readonly [x: number, y: number])[] = [
  [MID, 58],
  [MID - CUP_MOUTH, 49],
  [MID + CUP_MOUTH, 49],
];

/** The six-cup pyramid: rows of 1, 2 and 3, cups 10.4 units apart across a row. */
export const startCups = (): readonly Cup[] => {
  const cups: Cup[] = [];
  for (const [y, count] of ROWS) {
    for (let i = 0; i < count; i += 1) {
      cups.push({ id: cups.length, x: MID + (i - (count - 1) / 2) * GAP, y });
    }
  }
  return cups.slice(0, CUPS_PER_SEAT);
};

/** One cup alone in the centre of the far end, for a tie-break pair. */
export const lastCup = (id = 0): Cup => ({ id, x: LAST_CUP.x, y: LAST_CUP.y });

/**
 * The re-rack: when 3 cups remain they move into a tight triangle, at 1 cup left it moves to the
 * centre of the far end. Other counts leave the cups where they are. Cup ids are kept.
 */
export const rerack = (cups: readonly Cup[]): readonly Cup[] => {
  if (cups.length === 3) {
    return cups.map((cup, i) => ({
      id: cup.id,
      x: TRIANGLE[i]?.[0] ?? cup.x,
      y: TRIANGLE[i]?.[1] ?? cup.y,
    }));
  }
  if (cups.length === 1) return cups.map((cup) => lastCup(cup.id));
  return cups;
};
