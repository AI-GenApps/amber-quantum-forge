import {
  BOARD_THEMES as CORE_BOARD_THEMES,
  PIECE_SETS as CORE_PIECE_SETS,
  type Cosmetic,
} from "@web-games/chess-core";

/**
 * The cosmetics the Chess app offers. The core catalogue holds the four original boards and
 * piece sets (the unlockables); epic 26 puts the "Shatranj" board and the "Royale" pieces in
 * front of them as the new defaults, followed by the flat "Tournament Green" board and "Club"
 * pieces, then the board and pieces that go with each app theme (Tournament Hall, Midnight Arena,
 * Paper Edition). All of these are free, like the original first entries, so choosing an app theme
 * can always switch to its pair.
 */
export const DEFAULT_BOARD_THEME = "shatranj";
export const DEFAULT_PIECE_SET = "royale";

export const BOARD_THEMES: readonly Cosmetic[] = [
  { id: DEFAULT_BOARD_THEME, name: "Shatranj", stars: 0 },
  { id: "tournament-green", name: "Tournament Green", stars: 0 },
  { id: "tournament-hall", name: "Tournament Hall", stars: 0 },
  { id: "midnight-arena", name: "Midnight Arena", stars: 0 },
  { id: "paper-edition", name: "Paper Edition", stars: 0 },
  ...CORE_BOARD_THEMES,
];

export const PIECE_SETS: readonly Cosmetic[] = [
  { id: DEFAULT_PIECE_SET, name: "Royale", stars: 0 },
  { id: "club", name: "Club", stars: 0 },
  { id: "tournament-hall", name: "Hall", stars: 0 },
  { id: "midnight-arena", name: "Arena", stars: 0 },
  { id: "paper-edition", name: "Paper", stars: 0 },
  ...CORE_PIECE_SETS,
];

/** Ids that cost no stars, so they are available from the first launch. */
export const FREE_BOARD_THEMES: readonly string[] = BOARD_THEMES.filter(
  (theme) => theme.stars === 0,
).map((theme) => theme.id);

export const FREE_PIECE_SETS: readonly string[] = PIECE_SETS.filter((set) => set.stars === 0).map(
  (set) => set.id,
);
