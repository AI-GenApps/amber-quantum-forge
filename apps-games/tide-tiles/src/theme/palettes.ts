import { MAX_TIER } from "@web-games/tide-tiles-core";
import { contrastRatio, mix } from "./contrast";

/** Marks and numerals on tiles: near-black or white, whichever reads better. */
export const INK_DARK = "#04141C";
export const INK_LIGHT = "#FFFFFF";
export const MIN_TEXT_CONTRAST = 4.5;

export type PaletteName = "sea" | "colourBlind" | "highContrast";

export interface TileColour {
  readonly bg: string;
  readonly ink: string;
}

const inkFor = (bg: string): string =>
  contrastRatio(bg, INK_DARK) >= contrastRatio(bg, INK_LIGHT) ? INK_DARK : INK_LIGHT;

/** Nudges a colour (towards black or white, whichever is closer) until its ink reads at 4.5:1. */
export const fitTile = (colour: string): TileColour => {
  for (let step = 0; step <= 30; step += 1) {
    for (const target of [INK_LIGHT, "#000000"]) {
      const bg = mix(colour, target === INK_LIGHT ? "#FFFFFF" : "#000000", step * 0.02);
      const ink = inkFor(bg);
      if (contrastRatio(bg, ink) >= MIN_TEXT_CONTRAST) return { bg, ink };
    }
  }
  return { bg: colour, ink: inkFor(colour) };
};

/** Deep sea teal ramp for tiers 1 to 8, then a coral ramp, ending on a pale gold pearl. */
const SEA: readonly string[] = [
  "#E8F2EE",
  "#CBE7DF",
  "#9ED9CC",
  "#63C6B9",
  "#2FAFA5",
  "#1C8E94",
  "#17708A",
  "#14526F",
  "#FFD9C4",
  "#FFB99C",
  "#FF977D",
  "#F27562",
  "#D94E45",
  "#A83238",
  "#FFD66B",
];

/** A light-to-dark ramp that survives the common colour vision deficiencies (luminance steps plus hue). */
const COLOUR_BLIND: readonly string[] = [
  "#FDE725",
  "#E3E418",
  "#C2DF23",
  "#A0DA39",
  "#7AD151",
  "#54C568",
  "#35B779",
  "#22A884",
  "#1F9A8A",
  "#21908D",
  "#287D8E",
  "#33688E",
  "#3E4A89",
  "#482878",
  "#440154",
];

/** Strong two-colour steps: pure light tiles to pure dark tiles, alternating warm and cool. */
const HIGH_CONTRAST: readonly string[] = [
  "#FFFFFF",
  "#FFF3B0",
  "#FFD000",
  "#FF9F1C",
  "#FF6B35",
  "#E63946",
  "#B5179E",
  "#7209B7",
  "#3A0CA3",
  "#4361EE",
  "#4CC9F0",
  "#00B4A0",
  "#2D6A4F",
  "#1B4332",
  "#0B1F17",
];

const RAMPS: Readonly<Record<PaletteName, readonly string[]>> = {
  sea: SEA,
  colourBlind: COLOUR_BLIND,
  highContrast: HIGH_CONTRAST,
};

export const tileColours = (palette: PaletteName): readonly TileColour[] =>
  RAMPS[palette].slice(0, MAX_TIER).map(fitTile);

export const paletteFor = (settings: {
  readonly highContrast: boolean;
  readonly colourBlind: boolean;
}): PaletteName =>
  settings.highContrast ? "highContrast" : settings.colourBlind ? "colourBlind" : "sea";
