import { MAX_TIER } from "@web-games/hex-hive-core";
import type { ThemeTokens } from "@web-games/kit";
import { bestText } from "./contrast";

/** Original honeycomb palette: wax cream, amber and deep brown. */
export const PALETTE = {
  brown: "#2B1A06",
  comb: "#3A2410",
  combRaised: "#4A2F14",
  slot: "#4A2F14",
  cream: "#FFF6DC",
  creamMuted: "#D8C6A0",
  amber: "#F2B233",
  danger: "#E5584F",
  success: "#6FCF97",
  focus: "#8AD0FF",
  border: "#7A5A2E",
} as const;

export type PaletteName = "honey" | "safe";

/** Tile fills by tier (index 0 is tier 1). The honey ramp runs pollen to royal purple to gold. */
export const TILE_FILLS: Readonly<Record<PaletteName, readonly string[]>> = {
  honey: [
    "#F9EBA8",
    "#F6D868",
    "#F0BE3C",
    "#E8A02C",
    "#D9801F",
    "#B5521A",
    "#A8451F",
    "#8A2E2A",
    "#B0397A",
    "#F7C531",
    "#6C3FB0",
    "#2A72A8",
    "#2A7A5A",
    "#FFE27A",
  ],
  // A luminance ramp (light to dark, then a second ramp): never separates two tiers by hue alone.
  safe: [
    "#FDE725",
    "#B5DE2B",
    "#6DCD59",
    "#35B779",
    "#1F9E89",
    "#287583",
    "#31688E",
    "#3E4A89",
    "#482878",
    "#440154",
    "#E69F00",
    "#CC79A7",
    "#E06A0A",
    "#FFFFFF",
  ],
};

export interface TileColors {
  readonly fill: string;
  readonly text: string;
  readonly edge: string;
}

export const tileColors = (tier: number, palette: PaletteName): TileColors => {
  const ramp = TILE_FILLS[palette];
  const index = Math.min(Math.max(tier, 1), MAX_TIER) - 1;
  const fill = ramp[index] ?? "#FFFFFF";
  return { fill, text: bestText(fill, PALETTE.cream, PALETTE.brown), edge: PALETTE.cream };
};

export const HONEY_THEME: Readonly<ThemeTokens> = {
  colorBackground: PALETTE.brown,
  colorSurface: PALETTE.comb,
  colorSurfaceRaised: PALETTE.combRaised,
  colorText: PALETTE.cream,
  colorTextMuted: PALETTE.creamMuted,
  colorAccent: PALETTE.amber,
  colorAccentText: PALETTE.brown,
  colorDanger: "#FF9A8A",
  colorSuccess: PALETTE.success,
  colorOverlay: "rgba(20, 11, 2, 0.72)",
  colorBorder: PALETTE.border,
  colorFocus: PALETTE.focus,
  colorStarOn: PALETTE.amber,
  colorStarOff: "#6B5230",
  fontBody: '"Avenir Next", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif',
  fontDisplay: '"Trebuchet MS", "Avenir Next", "Segoe UI", system-ui, sans-serif',
  radiusSm: "8px",
  radiusMd: "14px",
  radiusLg: "22px",
  space: "8px",
  shadowRaised: "0 6px 16px rgba(0, 0, 0, 0.45)",
  durationFast: "120ms",
  durationBase: "240ms",
};

/** High contrast: black ground, white text, hard borders. */
export const CONTRAST_THEME: Readonly<ThemeTokens> = {
  ...HONEY_THEME,
  colorBackground: "#000000",
  colorSurface: "#14100A",
  colorSurfaceRaised: "#241C10",
  colorText: "#FFFFFF",
  colorTextMuted: "#E6DCC4",
  colorAccent: "#FFD34D",
  colorAccentText: "#000000",
  colorDanger: "#FFB3A8",
  colorBorder: "#FFFFFF",
  colorFocus: "#7FE0FF",
};
