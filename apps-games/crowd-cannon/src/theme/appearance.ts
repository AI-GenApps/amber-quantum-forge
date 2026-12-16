import { applyTheme, type ThemeTokens } from "@web-games/kit";
import { THEME_TOKENS } from "./tokens";

/** The high-contrast variant: near-black field, white text and borders, a brighter accent. */
export const CONTRAST_TOKENS: ThemeTokens = {
  ...THEME_TOKENS,
  colorBackground: "#03040F",
  colorSurface: "#0A0D2A",
  colorSurfaceRaised: "#151A4A",
  colorText: "#FFFFFF",
  colorTextMuted: "#E4E2FA",
  colorAccent: "#FFD27A",
  colorAccentText: "#000000",
  colorDanger: "#FF8A98",
  colorSuccess: "#7DF0E8",
  colorBorder: "#FFFFFF",
  colorFocus: "#FFFFFF",
  colorStarOff: "#8C93D8",
  colorOverlay: "rgba(0, 0, 10, 0.82)",
};

export interface Appearance {
  readonly highContrast: boolean;
  readonly reducedMotion: boolean;
  readonly leftHanded: boolean;
}

/** Writes the theme tokens and the `data-` switches the stylesheet reads. */
export const applyAppearance = (
  appearance: Appearance,
  root: HTMLElement = document.documentElement,
): void => {
  applyTheme(appearance.highContrast ? CONTRAST_TOKENS : THEME_TOKENS, root);
  root.dataset.contrast = String(appearance.highContrast);
  root.dataset.reduced = String(appearance.reducedMotion);
  root.dataset.lefty = String(appearance.leftHanded);
};
