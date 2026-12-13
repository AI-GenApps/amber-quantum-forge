import { applyTheme, type ThemeTokens } from "@web-games/kit";
import { GAME_ACCENT, GAME_BACKGROUND } from "../brand";
import { type PaletteName, tileColours } from "./palettes";

const FONT_DISPLAY =
  '"Avenir Next Rounded", "SF Pro Rounded", ui-rounded, "Nunito", system-ui, sans-serif';
const FONT_BODY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Deep sea teal and coral with foam-white text. */
export const SEA_TOKENS: Readonly<ThemeTokens> = {
  colorBackground: GAME_BACKGROUND,
  colorSurface: "#113A4F",
  colorSurfaceRaised: "#17506B",
  colorText: "#F3FAF8",
  colorTextMuted: "#B7D3D8",
  colorAccent: GAME_ACCENT,
  colorAccentText: "#04141C",
  colorDanger: "#FF8A75",
  colorSuccess: "#7FE0C2",
  colorOverlay: "rgba(3, 16, 24, 0.72)",
  colorBorder: "#4F8499",
  colorFocus: "#FFE08A",
  colorStarOn: "#FFD66B",
  colorStarOff: "#4F8499",
  fontBody: FONT_BODY,
  fontDisplay: FONT_DISPLAY,
  radiusSm: "8px",
  radiusMd: "14px",
  radiusLg: "24px",
  space: "8px",
  shadowRaised: "0 8px 22px rgba(0, 0, 0, 0.35)",
  durationFast: "120ms",
  durationBase: "240ms",
};

export const HIGH_CONTRAST_TOKENS: Readonly<ThemeTokens> = {
  ...SEA_TOKENS,
  colorBackground: "#000A10",
  colorSurface: "#041A26",
  colorSurfaceRaised: "#082B3D",
  colorText: "#FFFFFF",
  colorTextMuted: "#E2F1F4",
  colorAccent: "#5CF0DC",
  colorAccentText: "#000000",
  colorDanger: "#FFB0A3",
  colorSuccess: "#9BFFE0",
  colorBorder: "#9CCBD8",
  colorFocus: "#FFEB3B",
  colorStarOn: "#FFEB3B",
  colorStarOff: "#9CCBD8",
};

export const tokensFor = (highContrast: boolean): Readonly<ThemeTokens> =>
  highContrast ? HIGH_CONTRAST_TOKENS : SEA_TOKENS;

export interface ThemeSettings {
  readonly highContrast: boolean;
  readonly colourBlind: boolean;
  readonly reducedMotion: boolean;
}

/** Sets the colour tokens, the tile palette and the motion flag on the document. Returns an undo. */
export const applyGameTheme = (
  settings: ThemeSettings,
  palette: PaletteName,
  root: HTMLElement = document.documentElement,
): (() => void) => {
  const remove = applyTheme(tokensFor(settings.highContrast), root);
  tileColours(palette).forEach((colour, index) => {
    root.style.setProperty(`--tt-tile-${index + 1}`, colour.bg);
    root.style.setProperty(`--tt-ink-${index + 1}`, colour.ink);
  });
  root.dataset.reducedMotion = String(settings.reducedMotion);
  root.dataset.palette = palette;
  return () => {
    remove();
    delete root.dataset.reducedMotion;
    delete root.dataset.palette;
  };
};
