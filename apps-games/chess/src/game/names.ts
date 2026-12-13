import { type Color, WHITE } from "@web-games/chess-core";
import { readName } from "../save/config-sections";
import { DEFAULT_NAMES, type PlayerNames } from "../save/config-types";

/**
 * Banners and the result speak of "White" and "Black" until a player picks a name of their own;
 * from then on they use the names. The panels always show the names (Player 1 and Player 2 by default).
 */
export const customNames = (names: PlayerNames | null | undefined): PlayerNames | null =>
  names != null && (names[0] !== DEFAULT_NAMES[0] || names[1] !== DEFAULT_NAMES[1]) ? names : null;

export const nameOfColor = (names: PlayerNames, color: Color): string =>
  color === WHITE ? names[0] : names[1];

/** What the setup screen hands the game: trimmed, at most 16 characters, empty falls back. */
export const cleanNames = (names: readonly [string, string]): PlayerNames => [
  readName(names[0], DEFAULT_NAMES[0]),
  readName(names[1], DEFAULT_NAMES[1]),
];
