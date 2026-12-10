import { DEFAULT_BOARD_THEME, DEFAULT_PIECE_SET } from "@web-games/chess-core";

export interface BoardPalette {
  readonly id: string;
  readonly light: string;
  readonly dark: string;
  readonly frame: string;
  readonly hairline: string;
  readonly coordOnLight: string;
  readonly coordOnDark: string;
}

export interface SidePaint {
  readonly fill: string;
  readonly stroke: string;
  readonly opacity: number;
}

export interface PieceSetPaint {
  readonly id: string;
  readonly white: SidePaint;
  readonly black: SidePaint;
}

export interface MarkPaint {
  readonly core: string;
  readonly halo: string;
}

export const BOARD_PALETTES: readonly BoardPalette[] = [
  {
    id: "walnut-ivory",
    light: "#E8D6B0",
    dark: "#8B5A3C",
    frame: "#3A2616",
    hairline: "#B8893A",
    coordOnLight: "#3A2616",
    coordOnDark: "#FFFDF7",
  },
  {
    id: "felt-parchment",
    light: "#E9DCC3",
    dark: "#4F7A63",
    frame: "#2A1B12",
    hairline: "#E9DCC3",
    coordOnLight: "#1F3A2E",
    coordOnDark: "#FFFFFF",
  },
  {
    id: "slate-brass",
    light: "#C9CCD0",
    dark: "#5B6470",
    frame: "#B8893A",
    hairline: "#1B1410",
    coordOnLight: "#1B1410",
    coordOnDark: "#FFFFFF",
  },
  {
    id: "midnight-study",
    light: "#8C93B0",
    dark: "#2B3250",
    frame: "#1B1410",
    hairline: "#8C93B0",
    coordOnLight: "#10142A",
    coordOnDark: "#F4EBDD",
  },
];

export const HIGH_CONTRAST_BOARD: BoardPalette = {
  id: "high-contrast",
  light: "#FFF6E3",
  dark: "#3B2616",
  frame: "#000000",
  hairline: "#FFFFFF",
  coordOnLight: "#000000",
  coordOnDark: "#FFFFFF",
};

export const PIECE_PAINTS: readonly PieceSetPaint[] = [
  {
    id: "ivory-ebony",
    white: { fill: "#F7F0E1", stroke: "#2A1B12", opacity: 1 },
    black: { fill: "#2A1B12", stroke: "#F0D49A", opacity: 1 },
  },
  {
    id: "boxwood-rosewood",
    white: { fill: "#EBD29F", stroke: "#4A2A18", opacity: 1 },
    black: { fill: "#5A2B1F", stroke: "#F7E1B6", opacity: 1 },
  },
  {
    id: "brass-ink",
    white: { fill: "#E2BC5E", stroke: "#1B1410", opacity: 1 },
    black: { fill: "#1B1410", stroke: "#E2BC5E", opacity: 1 },
  },
  {
    id: "glass",
    white: { fill: "#FFFFFF", stroke: "#12161C", opacity: 0.85 },
    black: { fill: "#12161C", stroke: "#FFFFFF", opacity: 0.85 },
  },
];

export const HIGH_CONTRAST_PIECES: PieceSetPaint = {
  id: "high-contrast",
  white: { fill: "#FFFFFF", stroke: "#000000", opacity: 1 },
  black: { fill: "#000000", stroke: "#FFFFFF", opacity: 1 },
};

export const MARK_PAINT: MarkPaint = { core: "#1B1410", halo: "#FFF6E3" };
export const CHECK_PAINT: MarkPaint = { core: "#851C0A", halo: "#FFF6E3" };

export interface BoardStyle {
  readonly palette: BoardPalette;
  readonly pieces: PieceSetPaint;
  readonly highContrast: boolean;
}

export const resolveBoardStyle = (
  boardTheme: string,
  pieceSet: string,
  highContrast: boolean,
): BoardStyle => {
  if (highContrast) {
    return { palette: HIGH_CONTRAST_BOARD, pieces: HIGH_CONTRAST_PIECES, highContrast };
  }
  const palette =
    BOARD_PALETTES.find((entry) => entry.id === boardTheme) ??
    BOARD_PALETTES.find((entry) => entry.id === DEFAULT_BOARD_THEME) ??
    (BOARD_PALETTES[0] as BoardPalette);
  const pieces =
    PIECE_PAINTS.find((entry) => entry.id === pieceSet) ??
    PIECE_PAINTS.find((entry) => entry.id === DEFAULT_PIECE_SET) ??
    (PIECE_PAINTS[0] as PieceSetPaint);
  return { palette, pieces, highContrast };
};
