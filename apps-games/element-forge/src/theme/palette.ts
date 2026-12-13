import type { ThemeTokens } from "@web-games/kit";

/** Original palette: charcoal, molten orange and glass-blue. */
const FONT_BODY = 'ui-rounded, "Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif';
const FONT_DISPLAY = '"Avenir Next", "Trebuchet MS", ui-rounded, system-ui, sans-serif';

export const BASE_TOKENS: ThemeTokens = {
  colorBackground: "#1E1B1A",
  colorSurface: "#2B2624",
  colorSurfaceRaised: "#38312E",
  colorText: "#F6EFE8",
  colorTextMuted: "#CFC3B8",
  colorAccent: "#FF7A45",
  colorAccentText: "#1E1B1A",
  colorDanger: "#FF6B5E",
  colorSuccess: "#6EDBA8",
  colorOverlay: "rgba(12, 9, 8, 0.72)",
  colorBorder: "#8A7B70",
  colorFocus: "#8FD3FF",
  colorStarOn: "#FFC24A",
  colorStarOff: "#5A4F49",
  fontBody: FONT_BODY,
  fontDisplay: FONT_DISPLAY,
  radiusSm: "8px",
  radiusMd: "14px",
  radiusLg: "22px",
  space: "8px",
  shadowRaised: "0 6px 18px rgba(0, 0, 0, 0.45)",
  durationFast: "120ms",
  durationBase: "240ms",
};

export const CONTRAST_TOKENS: ThemeTokens = {
  ...BASE_TOKENS,
  colorBackground: "#000000",
  colorSurface: "#101010",
  colorSurfaceRaised: "#1C1C1C",
  colorText: "#FFFFFF",
  colorTextMuted: "#E6E6E6",
  colorAccent: "#FFD23F",
  colorAccentText: "#000000",
  colorDanger: "#FF8A80",
  colorSuccess: "#7DFFB8",
  colorOverlay: "rgba(0, 0, 0, 0.85)",
  colorBorder: "#FFFFFF",
  colorFocus: "#7DE3FF",
  colorStarOff: "#8A8A8A",
};

/** Fill of each of the 12 materials (index = tier) plus the catalyst. */
export interface TilePalette {
  readonly fills: readonly string[];
  readonly catalyst: string;
}

export const BASE_TILES: TilePalette = {
  fills: [
    "#7C6F66",
    "#DDBB7C",
    "#A5DCE9",
    "#6FB8E8",
    "#A78DEC",
    "#7FE0D2",
    "#B574D4",
    "#4A78E6",
    "#52C9C2",
    "#DDE2F4",
    "#FFC24A",
    "#FF6A3A",
  ],
  catalyst: "#FFF3D6",
};

export const CONTRAST_TILES: TilePalette = {
  fills: [
    "#8C8C8C",
    "#FFD23F",
    "#7DE3FF",
    "#3AA0FF",
    "#C9A7FF",
    "#5CFFD8",
    "#E070FF",
    "#5C86FF",
    "#00E0C0",
    "#FFFFFF",
    "#FFB000",
    "#FF5A2A",
  ],
  catalyst: "#FFFFFF",
};

/** Okabe-Ito based: each tier differs in hue or lightness from its neighbours. */
export const COLORBLIND_TILES: TilePalette = {
  fills: [
    "#8C8C8C",
    "#E69F00",
    "#A5DBF7",
    "#0072B2",
    "#F0E442",
    "#009E73",
    "#F2B6D6",
    "#1B2F7A",
    "#D55E00",
    "#F5F5F5",
    "#7A4A00",
    "#111111",
  ],
  catalyst: "#FFFFFF",
};
