import {
  BOARD_THEMES as CORE_BOARD_THEMES,
  PIECE_SETS as CORE_PIECE_SETS,
  type Cosmetic,
} from "@web-games/chess-core";

/**
 * The cosmetics the Chess app offers. The core catalogue holds the four original boards and
 * piece sets (the unlockables); epic 26 puts the "Shatranj" board and the "Royale" pieces in
 * front of them as the new defaults, followed by the flat "Tournament Green" board and "Club"
 * pieces. All four are free, like the original first entries.
 */
export const DEFAULT_BOARD_THEME = "shatranj";
export const DEFAULT_PIECE_SET = "royale";

export const BOARD_THEMES: readonly Cosmetic[] = [
  { id: DEFAULT_BOARD_THEME, name: "Shatranj", stars: 0 },
  { id: "tournament-green", name: "Tournament Green", stars: 0 },
  ...CORE_BOARD_THEMES,
];

export const PIECE_SETS: readonly Cosmetic[] = [
  { id: DEFAULT_PIECE_SET, name: "Royale", stars: 0 },
  { id: "club", name: "Club", stars: 0 },
  ...CORE_PIECE_SETS,
];

/** Ids that cost no stars, so they are available from the first launch. */
export const FREE_BOARD_THEMES: readonly string[] = BOARD_THEMES.filter(
  (theme) => theme.stars === 0,
).map((theme) => theme.id);

export const FREE_PIECE_SETS: readonly string[] = PIECE_SETS.filter((set) => set.stars === 0).map(
  (set) => set.id,
);
