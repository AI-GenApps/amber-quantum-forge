import { applyTheme, type ThemeTokens } from "@web-games/kit";
import { FONT_BODY, FONT_DISPLAY } from "./fonts";
import { PALETTE } from "./palette";

export const HIT_PX = 44;

export const darkTheme: Readonly<ThemeTokens> = {
  colorBackground: PALETTE.walnut,
  colorSurface: "#3A281B",
  colorSurfaceRaised: PALETTE.walnutLight,
  colorText: PALETTE.ivory,
  colorTextMuted: "#D2C5AB",
  colorAccent: PALETTE.brass,
  colorAccentText: PALETTE.ink,
  colorDanger: "#EC8866",
  colorSuccess: "#7CC3A2",
  colorOverlay: "rgba(20, 12, 8, 0.78)",
  colorBorder: "#B9996A",
  colorFocus: "#F2C66B",
  colorStarOn: "#E3B24F",
  colorStarOff: "#9A866F",
  fontBody: FONT_BODY,
  fontDisplay: FONT_DISPLAY,
  radiusSm: "6px",
  radiusMd: "10px",
  radiusLg: "18px",
  space: "8px",
  shadowRaised: "0 6px 16px rgba(10, 6, 3, 0.5)",
  durationFast: "120ms",
  durationBase: "240ms",
};

export const highContrastTheme: Readonly<ThemeTokens> = {
  ...darkTheme,
  colorBackground: "#150E09",
  colorSurface: "#21150D",
  colorSurfaceRaised: "#2E1E13",
  colorText: "#FFFFFF",
  colorTextMuted: "#EADFCB",
  colorAccent: "#F0B54A",
  colorAccentText: "#000000",
  colorDanger: "#FF9F80",
  colorSuccess: "#97E6C0",
  colorBorder: "#F4EBDD",
  colorFocus: "#FFFFFF",
  colorStarOn: "#FFC85C",
  colorStarOff: "#BFAD94",
};

export interface GameTokens {
  readonly hit: string;
  readonly durationMove: string;
  readonly durationSheet: string;
  readonly brass: string;
  readonly felt: string;
  readonly ember: string;
  readonly parchment: string;
  readonly ink: string;
  readonly outline: string;
}

export const gameTokensFor = (highContrast: boolean, reducedMotion: boolean): GameTokens => ({
  hit: `${HIT_PX}px`,
  durationMove: reducedMotion ? "0ms" : "180ms",
  durationSheet: reducedMotion ? "0ms" : "220ms",
  brass: PALETTE.brass,
  felt: PALETTE.felt,
  ember: PALETTE.ember,
  parchment: PALETTE.parchment,
  ink: PALETTE.ink,
  outline: highContrast ? "4px" : "2px",
});

export const themeFor = (highContrast: boolean, reducedMotion = false): ThemeTokens => {
  const base = highContrast ? highContrastTheme : darkTheme;
  return reducedMotion ? { ...base, durationFast: "0ms", durationBase: "0ms" } : { ...base };
};

export interface ThemeRoot {
  readonly style: CSSStyleDeclaration;
  readonly dataset: DOMStringMap;
}

const GAME_VARS: Record<keyof GameTokens, string> = {
  hit: "--ch-hit",
  durationMove: "--ch-duration-move",
  durationSheet: "--ch-duration-sheet",
  brass: "--ch-brass",
  felt: "--ch-felt",
  ember: "--ch-ember",
  parchment: "--ch-parchment",
  ink: "--ch-ink",
  outline: "--ch-outline",
};

export const applyGameTheme = (
  highContrast: boolean,
  reducedMotion = false,
  root: ThemeRoot = document.documentElement,
): (() => void) => {
  const undo = applyTheme(themeFor(highContrast, reducedMotion), root);
  const tokens = gameTokensFor(highContrast, reducedMotion);
  for (const key of Object.keys(GAME_VARS) as Array<keyof GameTokens>) {
    root.style.setProperty(GAME_VARS[key], tokens[key]);
  }
  root.dataset.contrast = highContrast ? "high" : "normal";
  root.dataset.reducedMotion = reducedMotion ? "true" : "false";
  return () => {
    undo();
    for (const name of Object.values(GAME_VARS)) root.style.removeProperty(name);
    delete root.dataset.contrast;
    delete root.dataset.reducedMotion;
  };
};
