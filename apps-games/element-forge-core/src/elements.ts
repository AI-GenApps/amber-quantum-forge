/**
 * The element chain and every tunable number of the rules, as data. Tests assert these tables, so
 * a change here is a rules change and goes into `.agents/games/element-forge/decisions-log.md`.
 */

export interface Element {
  /** Stable slug: art file names and the collection book key. */
  readonly id: string;
  readonly name: string;
  /** One line shown in the collection book. */
  readonly blurb: string;
  /** Points awarded each time this element is forged by a merge (pebbles are never forged). */
  readonly points: number;
}

/** Index in this list = tier. Tier 0 is what the forge spawns, the last tier is the goal. */
export const ELEMENTS: readonly Element[] = [
  {
    id: "pebble",
    name: "Pebble",
    blurb: "A river-worn stone, the first spark of the forge.",
    points: 0,
  },
  { id: "sand", name: "Sand", blurb: "Two pebbles ground to a warm, fine grain.", points: 10 },
  { id: "glass", name: "Glass", blurb: "Sand melted clear in the first furnace.", points: 30 },
  { id: "lens", name: "Lens", blurb: "Glass ground and polished to bend the light.", points: 60 },
  { id: "prism", name: "Prism", blurb: "A lens cut to split daylight into colour.", points: 100 },
  {
    id: "crystal",
    name: "Crystal",
    blurb: "A prism grown cold and perfect over a long night.",
    points: 150,
  },
  {
    id: "geode",
    name: "Geode",
    blurb: "A plain stone cracked open on a glittering heart.",
    points: 210,
  },
  {
    id: "sapphire",
    name: "Sapphire",
    blurb: "Deep blue, cut from the heart of a geode.",
    points: 280,
  },
  {
    id: "starglass",
    name: "Starglass",
    blurb: "Glass that remembers every star it has caught.",
    points: 360,
  },
  { id: "moonstone", name: "Moonstone", blurb: "Pale, cool and quietly glowing.", points: 450 },
  {
    id: "sunstone",
    name: "Sunstone",
    blurb: "A stone that keeps the warmth of a whole summer.",
    points: 550,
  },
  {
    id: "forge-heart",
    name: "Forge Heart",
    blurb: "The ember at the centre of every forge.",
    points: 660,
  },
];

/** Number of materials in the chain. */
export const ELEMENT_COUNT = 12;
/** Highest tier: the last material. Reaching it wins the run (play continues). */
export const TOP_TIER = ELEMENT_COUNT - 1;
/** Bitmask with one bit per tier: the shape of `State.discovered` and `Save.book`. */
export const BOOK_MASK = (1 << ELEMENT_COUNT) - 1;

export const BOARD_SIZE = 4;
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

/** Cell values: 0 empty, 1..12 a material (tier + 1), 13 a catalyst. */
export const EMPTY = 0;
export const CATALYST = ELEMENT_COUNT + 1;

/** A catalyst spawns, instead of a material, after every move whose number is a multiple of this. */
export const CATALYST_EVERY = 25;
/** Points when a catalyst meets a tile that is already the last material (the tile cannot rise). */
export const CATALYST_CAP_BONUS = 50;

/** One in this many spawned materials is a sand instead of a pebble. */
export const SAND_ONE_IN = 10;

/** Undos available per game (client side only; undone moves never reach a replay). */
export const UNDO_LIMIT = 3;

/** Directions: the move codes of the game, in the order of `legalMoves`. */
export const UP = 0;
export const RIGHT = 1;
export const DOWN = 2;
export const LEFT = 3;
export const DIRECTION_COUNT = 4;

export const isCatalyst = (cell: number): boolean => cell === CATALYST;
export const isMaterial = (cell: number): boolean => cell >= 1 && cell <= ELEMENT_COUNT;
/** The tier of a material cell, or -1 for an empty cell or a catalyst. */
export const tierOf = (cell: number): number => (isMaterial(cell) ? cell - 1 : -1);
