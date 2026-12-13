import { COLS } from "@web-games/drop-fuse-core";

export type KeyAction =
  | { readonly kind: "drop"; readonly column: number }
  | { readonly kind: "focus"; readonly delta: -1 | 1 }
  | { readonly kind: "undo" }
  | { readonly kind: "menu" };

/**
 * Keyboard map of the game screen. Number keys 1 to 5 drop into that column, the arrow keys move
 * between columns (Enter and Space then press the focused column), U or Z undo.
 */
export const keyAction = (key: string, modifier = false): KeyAction | null => {
  if (modifier) return null;
  if (/^[1-9]$/.test(key)) {
    const column = Number(key) - 1;
    return column < COLS ? { kind: "drop", column } : null;
  }
  switch (key) {
    case "ArrowLeft":
      return { kind: "focus", delta: -1 };
    case "ArrowRight":
      return { kind: "focus", delta: 1 };
    case "u":
    case "U":
    case "z":
    case "Z":
      return { kind: "undo" };
    case "Escape":
    case "p":
    case "P":
      return { kind: "menu" };
    default:
      return null;
  }
};

/** The column a horizontal pointer position falls in; null when it is outside the board. */
export const columnAt = (x: number, left: number, width: number): number | null => {
  if (width <= 0 || x < left || x > left + width) return null;
  return Math.min(COLS - 1, Math.floor(((x - left) / width) * COLS));
};

/** Column after moving the keyboard focus, clamped to the board. */
export const stepColumn = (current: number | null, delta: -1 | 1): number => {
  if (current === null) return delta > 0 ? 0 : COLS - 1;
  return Math.min(COLS - 1, Math.max(0, current + delta));
};
