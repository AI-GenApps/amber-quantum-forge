import type { ThemeTokens } from "@web-games/kit";
import { KEY, MAX_TIER } from "@web-games/merge-trails-core";
import { readableOn } from "./contrast";

/** Original forest, frost and slate palette of the trail map. */
export const PALETTE = {
  forest: "#12281E",
  moss: "#5CCB7A",
  pine: "#1B3A2B",
  slate: "#243540",
  slateCell: "#2F4552",
  frost: "#BFE3F2",
  lantern: "#F6D365",
} as const;

const BASE_FONTS = {
  fontBody: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  fontDisplay: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif',
};
const SHAPE = {
  radiusSm: "8px",
  radiusMd: "14px",
  radiusLg: "22px",
  space: "8px",
  shadowRaised: "0 6px 16px rgba(0, 0, 0, 0.4)",
  durationFast: "120ms",
  durationBase: "240ms",
};

export const NORMAL_TOKENS: ThemeTokens = {
  ...BASE_FONTS,
  ...SHAPE,
  colorBackground: PALETTE.forest,
  colorSurface: PALETTE.pine,
  colorSurfaceRaised: "#234A37",
  colorText: "#F1F6F1",
  colorTextMuted: "#B9D0C2",
  colorAccent: PALETTE.moss,
  colorAccentText: "#08170E",
  colorDanger: "#FF9484",
  colorSuccess: "#7BE0A0",
  colorOverlay: "rgba(6, 16, 11, 0.74)",
  colorBorder: "#4C7D63",
  colorFocus: "#8AD4FF",
  colorStarOn: PALETTE.lantern,
  colorStarOff: "#587A69",
};

export const CONTRAST_TOKENS: ThemeTokens = {
  ...NORMAL_TOKENS,
  colorBackground: "#000000",
  colorSurface: "#0B0B0B",
  colorSurfaceRaised: "#1A1A1A",
  colorText: "#FFFFFF",
  colorTextMuted: "#E6E6E6",
  colorAccent: "#FFD60A",
  colorAccentText: "#000000",
  colorDanger: "#FF8A7A",
  colorSuccess: "#7DF0A5",
  colorBorder: "#FFFFFF",
  colorFocus: "#7AD7FF",
  colorStarOff: "#9A9A9A",
};

export interface TileColour {
  readonly bg: string;
  readonly fg: string;
}

const DARK_TEXT = "#07130C";
const LIGHT_TEXT = "#FFFFFF";

const ramp = (backgrounds: readonly string[]): readonly TileColour[] =>
  backgrounds.map((bg) => ({ bg, fg: readableOn(bg, DARK_TEXT, LIGHT_TEXT) }));

/** Tier 1 to 12, moss through frost to lantern and ember; index 0 is tier 1. */
const NORMAL_BACKGROUNDS = [
  "#D6EFCB",
  "#A8DDA0",
  "#6CC48A",
  "#3FAE8C",
  "#2E9BA6",
  "#4FA8D8",
  "#9AD3F0",
  "#E4F4FB",
  "#F2D98B",
  "#F0B84A",
  "#E88B3C",
  "#C94B38",
];

/** One steady light-to-dark ramp (every tier is darker than the one before), readable without telling hues apart. */
const STEADY_BACKGROUNDS = [
  "#ECE994",
  "#C0DE46",
  "#73D626",
  "#27CA24",
  "#20B75D",
  "#1DA58C",
  "#2093B7",
  "#407FDD",
  "#5A60E2",
  "#7443DE",
  "#8D22BF",
  "#941A8F",
];

export const KEY_BACKGROUND = "#F6D365";

export type Palette = "normal" | "steady";

export const TILE_RAMPS: Readonly<Record<Palette, readonly TileColour[]>> = {
  normal: ramp(NORMAL_BACKGROUNDS),
  steady: ramp(STEADY_BACKGROUNDS),
};

export const KEY_COLOUR: TileColour = { bg: KEY_BACKGROUND, fg: DARK_TEXT };

/** The colours of a tile: a tier 1 to 12, or 13 for the key tile. */
export const tileColour = (tier: number, palette: Palette): TileColour =>
  tier === KEY
    ? KEY_COLOUR
    : (TILE_RAMPS[palette][Math.min(Math.max(tier, 1), MAX_TIER) - 1] ?? KEY_COLOUR);

export const paletteFor = (colourBlind: boolean, highContrast: boolean): Palette =>
  colourBlind || highContrast ? "steady" : "normal";
