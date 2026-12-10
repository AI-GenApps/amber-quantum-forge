import { applyTheme, type ThemeTokens } from "@web-games/kit";
import { FONT_BODY, FONT_DISPLAY, FONT_MONO } from "./fonts";
import { PALETTE } from "./palette";

export const HIT_PX = 44;

export const darkTheme: Readonly<ThemeTokens> = {
  colorBackground: PALETTE.indigo,
  colorSurface: PALETTE.panel,
  colorSurfaceRaised: PALETTE.panelRaised,
  colorText: PALETTE.ivory,
  colorTextMuted: PALETTE.muted,
  colorAccent: PALETTE.saffron,
  colorAccentText: PALETTE.indigo,
  colorDanger: PALETTE.danger,
  colorSuccess: PALETTE.success,
  colorOverlay: "rgba(12, 10, 36, 0.8)",
  colorBorder: PALETTE.border,
  colorFocus: PALETTE.saffronHigh,
  colorStarOn: PALETTE.saffron,
  colorStarOff: "#8A84C4",
  fontBody: FONT_BODY,
  fontDisplay: FONT_DISPLAY,
  radiusSm: "8px",
  radiusMd: "14px",
  radiusLg: "20px",
  space: "8px",
  shadowRaised: "0 12px 30px rgba(6, 5, 24, 0.5)",
  durationFast: "120ms",
  durationBase: "240ms",
};

export const highContrastTheme: Readonly<ThemeTokens> = {
  ...darkTheme,
  colorBackground: "#0C0A24",
  colorSurface: "#15123A",
  colorSurfaceRaised: "#1D1A4D",
  colorText: "#FFFFFF",
  colorTextMuted: "#E3E0F7",
  colorAccent: "#FFC15A",
  colorAccentText: "#000000",
  colorDanger: "#FFB0A0",
  colorSuccess: "#A4F0CE",
  colorBorder: "#F4EBDD",
  colorFocus: "#FFFFFF",
  colorStarOn: "#FFC85C",
  colorStarOff: "#C7C2EC",
};

export interface GameTokens {
  readonly hit: string;
  readonly durationMove: string;
  readonly durationSheet: string;
  readonly saffron: string;
  readonly jade: string;
  readonly gold: string;
  readonly goldLight: string;
  readonly ivory: string;
  readonly indigo: string;
  readonly edge: string;
  readonly fontMono: string;
  readonly outline: string;
}

export const gameTokensFor = (highContrast: boolean, reducedMotion: boolean): GameTokens => ({
  hit: `${HIT_PX}px`,
  durationMove: reducedMotion ? "0ms" : "180ms",
  durationSheet: reducedMotion ? "0ms" : "220ms",
  saffron: PALETTE.saffron,
  jade: PALETTE.jade,
  gold: PALETTE.gold,
  goldLight: PALETTE.goldLight,
  ivory: PALETTE.ivory,
  indigo: PALETTE.indigo,
  edge: highContrast ? "#FFFFFF" : PALETTE.edge,
  fontMono: FONT_MONO,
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
  saffron: "--ch-saffron",
  jade: "--ch-jade",
  gold: "--ch-gold",
  goldLight: "--ch-gold-light",
  ivory: "--ch-ivory",
  indigo: "--ch-indigo",
  edge: "--ch-edge",
  fontMono: "--ch-font-mono",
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
