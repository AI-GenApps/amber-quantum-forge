import { ELEMENT_COUNT } from "@web-games/element-forge-core";
import { applyTheme, type ThemeTokens } from "@web-games/kit";
import type { ViewSettings } from "../state/settings";
import { inkFor } from "./contrast";
import {
  BASE_TILES,
  BASE_TOKENS,
  COLORBLIND_TILES,
  CONTRAST_TILES,
  CONTRAST_TOKENS,
  type TilePalette,
} from "./palette";

export interface ThemeChoice {
  readonly tokens: ThemeTokens;
  readonly tiles: TilePalette;
}

type ThemeSettings = Pick<ViewSettings, "highContrast" | "colorBlind">;

/** High contrast swaps the interface colours; colour-blind friendly swaps the tile colours. */
export const themeFor = (settings: ThemeSettings): ThemeChoice => ({
  tokens: settings.highContrast ? CONTRAST_TOKENS : BASE_TOKENS,
  tiles: settings.colorBlind
    ? COLORBLIND_TILES
    : settings.highContrast
      ? CONTRAST_TILES
      : BASE_TILES,
});

/** `--ef-tile-N` and `--ef-ink-N` custom properties for the tile fills and the text on them. */
export const tileVars = (tiles: TilePalette): Record<string, string> => {
  const vars: Record<string, string> = {};
  for (let tier = 0; tier < ELEMENT_COUNT; tier += 1) {
    const fill = tiles.fills[tier] ?? "#777777";
    vars[`--ef-tile-${tier}`] = fill;
    vars[`--ef-ink-${tier}`] = inkFor(fill);
  }
  vars["--ef-tile-catalyst"] = tiles.catalyst;
  vars["--ef-ink-catalyst"] = inkFor(tiles.catalyst);
  return vars;
};

export const applyGameTheme = (settings: ThemeSettings): (() => void) =>
  applyTheme(themeFor(settings).tokens);
