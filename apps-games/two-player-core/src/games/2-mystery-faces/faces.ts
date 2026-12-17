export type Skin = 0 | 1 | 2 | 3;
export type HairColor = "black" | "brown" | "red" | "blond" | "grey" | "none";
export type HairShape = "short" | "long" | "curly" | "bald";
export type FacialHair = "none" | "moustache" | "beard";
export type EyeColor = "blue" | "brown" | "green";

/** One original face, assembled in code from these traits. It has no name. */
export interface Face {
  /** Skin tone from lightest (0) to deepest (3). */
  readonly skin: Skin;
  /** `none` for a bald face. */
  readonly hairColor: HairColor;
  readonly hairShape: HairShape;
  readonly hat: boolean;
  readonly glasses: boolean;
  readonly facialHair: FacialHair;
  readonly eyes: EyeColor;
  readonly earrings: boolean;
}

type Row = readonly [Skin, HairColor, HairShape, boolean, boolean, FacialHair, EyeColor, boolean];

const ROWS: readonly Row[] = [
  [1, "black", "long", false, false, "none", "green", false],
  [3, "black", "long", true, false, "beard", "green", false],
  [0, "black", "short", false, true, "none", "green", false],
  [0, "red", "short", false, false, "none", "brown", true],
  [3, "black", "long", false, false, "none", "brown", false],
  [1, "grey", "short", false, false, "moustache", "blue", false],
  [2, "grey", "short", false, true, "moustache", "brown", true],
  [0, "brown", "short", true, false, "none", "blue", true],
  [3, "brown", "short", false, false, "none", "green", false],
  [2, "red", "short", false, false, "none", "blue", false],
  [1, "black", "curly", false, true, "none", "brown", false],
  [1, "blond", "long", false, false, "none", "brown", true],
  [0, "brown", "short", false, false, "none", "green", false],
  [2, "grey", "long", false, false, "none", "green", false],
  [3, "brown", "curly", true, true, "none", "blue", false],
  [2, "black", "short", false, false, "moustache", "green", false],
  [1, "blond", "short", false, true, "none", "brown", false],
  [2, "blond", "long", true, false, "none", "green", false],
  [0, "brown", "curly", false, false, "beard", "green", false],
  [0, "red", "short", true, false, "none", "green", true],
  [0, "blond", "short", false, false, "none", "blue", false],
  [0, "red", "short", true, true, "none", "green", true],
  [0, "black", "curly", true, true, "none", "brown", false],
  [0, "brown", "long", false, false, "none", "brown", false],
  [2, "black", "curly", true, false, "beard", "blue", false],
  [0, "brown", "curly", false, false, "none", "brown", true],
  [0, "none", "bald", false, true, "none", "brown", false],
  [1, "none", "bald", false, false, "moustache", "green", false],
  [3, "none", "bald", false, false, "none", "blue", false],
  [0, "none", "bald", true, true, "beard", "blue", false],
];

/** The 30 faces; a face's id is its index. Every face has a different trait combination. */
export const FACES: readonly Face[] = ROWS.map(
  ([skin, hairColor, hairShape, hat, glasses, facialHair, eyes, earrings]) => ({
    skin,
    hairColor,
    hairShape,
    hat,
    glasses,
    facialHair,
    eyes,
    earrings,
  }),
);

export const GRID_COLUMNS = 5;
export const GRID_ROWS = 6;
const COLUMN_LETTERS = "ABCDE";

/** Card label for a grid position (0 to 29, row by row): column letter then row digit, A1 to E6. */
export const positionLabel = (position: number): string => {
  if (!Number.isInteger(position) || position < 0 || position >= GRID_COLUMNS * GRID_ROWS) {
    throw new RangeError(`positionLabel: no grid position ${position}`);
  }
  return `${COLUMN_LETTERS[position % GRID_COLUMNS]}${Math.floor(position / GRID_COLUMNS) + 1}`;
};
