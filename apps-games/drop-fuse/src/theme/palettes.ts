import { MAX_TIER } from "@web-games/drop-fuse-core";
import type { ThemeTokens } from "@web-games/kit";

export type PaletteId = "default" | "highContrast" | "colorBlind";

export interface Palette {
  readonly id: PaletteId;
  readonly tokens: Partial<ThemeTokens>;
  /** Board background, cell background and tile colours (index 0 is tier 1). */
  readonly board: string;
  readonly cell: string;
  readonly tiers: readonly string[];
  /** Tile outline: strong in high contrast so a tile never depends on fill alone. */
  readonly tileEdge: string;
  readonly ember: string;
}

const FONT = 'ui-rounded, "Avenir Next", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const DISPLAY = 'ui-rounded, "Avenir Next", "Trebuchet MS", system-ui, sans-serif';

const base: Partial<ThemeTokens> = {
  fontBody: FONT,
  fontDisplay: DISPLAY,
  radiusSm: "8px",
  radiusMd: "14px",
  radiusLg: "24px",
  space: "8px",
  durationFast: "120ms",
  durationBase: "240ms",
  colorOverlay: "rgba(10, 4, 24, 0.72)",
  shadowRaised: "0 10px 28px rgba(8, 2, 20, 0.5)",
};

export const DEFAULT_PALETTE: Palette = {
  id: "default",
  tokens: {
    ...base,
    colorBackground: "#1F1236",
    colorSurface: "#2A1A4A",
    colorSurfaceRaised: "#36235D",
    colorText: "#F4F1EA",
    colorTextMuted: "#C4B8E2",
    colorAccent: "#B58CFF",
    colorAccentText: "#1A0B33",
    colorDanger: "#FF7A7A",
    colorSuccess: "#6FE3A8",
    colorBorder: "#5A4694",
    colorFocus: "#FFD84D",
    colorStarOn: "#FFD84D",
    colorStarOff: "#4A3A78",
  },
  board: "#150A28",
  cell: "#22143F",
  tiers: [
    "#6A4CC4",
    "#8F63F0",
    "#B572F5",
    "#D66BE0",
    "#F0629F",
    "#FF6B6B",
    "#FF8A3D",
    "#FFB02E",
    "#FFD84D",
    "#FFF1A8",
    "#9AF0FF",
    "#FFFFFF",
  ],
  tileEdge: "rgba(255, 255, 255, 0.28)",
  ember: "#FF8A3D",
};

export const HIGH_CONTRAST_PALETTE: Palette = {
  id: "highContrast",
  tokens: {
    ...base,
    colorBackground: "#000000",
    colorSurface: "#0D0D0D",
    colorSurfaceRaised: "#1A1A1A",
    colorText: "#FFFFFF",
    colorTextMuted: "#E0E0E0",
    colorAccent: "#FFEA00",
    colorAccentText: "#000000",
    colorDanger: "#FF8A8A",
    colorSuccess: "#7CFFB0",
    colorBorder: "#FFFFFF",
    colorFocus: "#00E5FF",
    colorStarOn: "#FFEA00",
    colorStarOff: "#6E6E6E",
    colorOverlay: "rgba(0, 0, 0, 0.88)",
  },
  board: "#000000",
  cell: "#141414",
  tiers: [
    "#2A5FEA",
    "#00B8D9",
    "#00C853",
    "#C6FF00",
    "#FFEA00",
    "#FFAB00",
    "#FF6D00",
    "#FF3D71",
    "#E040FB",
    "#B388FF",
    "#E0E0E0",
    "#FFFFFF",
  ],
  tileEdge: "#FFFFFF",
  ember: "#FFAB00",
};

/** Built on the Okabe-Ito set, which stays distinguishable for the common colour-vision types. */
export const COLOR_BLIND_PALETTE: Palette = {
  id: "colorBlind",
  tokens: {
    ...DEFAULT_PALETTE.tokens,
    colorAccent: "#56B4E9",
    colorFocus: "#F0E442",
  },
  board: "#150A28",
  cell: "#22143F",
  tiers: [
    "#0072B2",
    "#56B4E9",
    "#009E73",
    "#8FE0C0",
    "#F0E442",
    "#E69F00",
    "#D55E00",
    "#CC79A7",
    "#F4C6DC",
    "#C9D1D9",
    "#FFFFFF",
    "#FFF8C2",
  ],
  tileEdge: "rgba(255, 255, 255, 0.4)",
  ember: "#E69F00",
};

export const PALETTES: Readonly<Record<PaletteId, Palette>> = {
  default: DEFAULT_PALETTE,
  highContrast: HIGH_CONTRAST_PALETTE,
  colorBlind: COLOR_BLIND_PALETTE,
};

export const TIER_COUNT = MAX_TIER;

/** High contrast wins over colour-blind: it is the stricter of the two. */
export const paletteFor = (settings: {
  readonly highContrast: boolean;
  readonly colorBlind: boolean;
}): Palette =>
  settings.highContrast
    ? HIGH_CONTRAST_PALETTE
    : settings.colorBlind
      ? COLOR_BLIND_PALETTE
      : DEFAULT_PALETTE;
