import { applyTheme } from "@web-games/kit";
import { CONTRAST_TOKENS, NORMAL_TOKENS, paletteFor } from "./palette";

export interface Appearance {
  readonly highContrast: boolean;
  readonly colourBlind: boolean;
  readonly reducedMotion: boolean;
}

/** Writes the theme tokens and the three `data-` switches the stylesheet reads. */
export const applyAppearance = (
  appearance: Appearance,
  root: HTMLElement = document.documentElement,
): void => {
  applyTheme(appearance.highContrast ? CONTRAST_TOKENS : NORMAL_TOKENS, root);
  root.dataset.contrast = String(appearance.highContrast);
  root.dataset.reduced = String(appearance.reducedMotion);
  root.dataset.palette = paletteFor(appearance.colourBlind, appearance.highContrast);
};
