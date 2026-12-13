import { applyTheme } from "@web-games/kit";
import type { AppSettings } from "../settings/settings";
import { CONTRAST_THEME, HONEY_THEME, type PaletteName } from "./palette";

export const paletteFor = (
  settings: Pick<AppSettings, "highContrast" | "colorBlind">,
): PaletteName => (settings.highContrast || settings.colorBlind ? "safe" : "honey");

/** Applies the kit tokens and the data attributes the stylesheet keys on. */
export const applyAppearance = (
  settings: Pick<AppSettings, "highContrast" | "colorBlind">,
  reducedMotion: boolean,
  root: HTMLElement = document.documentElement,
): void => {
  applyTheme(settings.highContrast ? CONTRAST_THEME : HONEY_THEME, root);
  root.dataset.contrast = settings.highContrast ? "high" : "normal";
  root.dataset.palette = paletteFor(settings);
  root.dataset.motion = reducedMotion ? "reduced" : "full";
};
