import { applyTheme, type ThemeTokens } from "@web-games/kit";
import {
  type AppThemeId,
  appThemeOf,
  effectiveAppTheme,
  type ThemeGameColors,
  type ThemeTypography,
} from "./appThemes";

export const HIT_PX = 44;

/** The default (Shatranj Royale) interface tokens. */
export const darkTheme: Readonly<ThemeTokens> = appThemeOf("shatranj").tokens;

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

export interface GameTokens extends ThemeGameColors, ThemeTypography {
  readonly hit: string;
  readonly durationMove: string;
  readonly durationSheet: string;
  readonly fontMono: string;
  readonly outline: string;
}

export const gameTokensFor = (
  appTheme: AppThemeId,
  highContrast: boolean,
  reducedMotion: boolean,
): GameTokens => {
  const { game, type, fonts } = effectiveAppTheme(appTheme, highContrast);
  return {
    ...game,
    ...type,
    hit: `${HIT_PX}px`,
    durationMove: reducedMotion ? "0ms" : "180ms",
    durationSheet: reducedMotion ? "0ms" : "220ms",
    edge: highContrast ? "#FFFFFF" : game.edge,
    fontMono: fonts.mono,
    outline: highContrast ? "4px" : "2px",
  };
};

export const themeFor = (
  appTheme: AppThemeId,
  highContrast: boolean,
  reducedMotion = false,
): ThemeTokens => {
  const base = highContrast ? highContrastTheme : appThemeOf(appTheme).tokens;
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
  groundRgb: "--ch-ground-rgb",
  shadowRgb: "--ch-shadow-rgb",
  accentRgb: "--ch-accent-rgb",
  shadowBoard: "--ch-shadow-board",
  shadowCard: "--ch-shadow-card",
  discLight: "--ch-disc-light",
  discDark: "--ch-disc-dark",
  emblemField: "--ch-emblem-field",
  whiteFill: "--ch-white-fill",
  blackFill: "--ch-black-fill",
  blackStroke: "--ch-black-stroke",
  clockLow: "--ch-clock-low",
  swatch: "--ch-swatch-bg",
  track: "--ch-track",
  headCase: "--ch-head-case",
  headStyle: "--ch-head-style",
  headWeight: "--ch-head-weight",
  headScale: "--ch-head-scale",
  btnCase: "--ch-btn-case",
  btnStyle: "--ch-btn-style",
  btnWeight: "--ch-btn-weight",
  btnScale: "--ch-btn-scale",
};

const BACKDROP_VARS = {
  top: "--ch-bd-top",
  bottom: "--ch-bd-bottom",
  accent: "--ch-bd-accent",
} as const;

export const applyGameTheme = (
  appTheme: AppThemeId,
  highContrast: boolean,
  reducedMotion = false,
  root: ThemeRoot = document.documentElement,
): (() => void) => {
  const theme = effectiveAppTheme(appTheme, highContrast);
  const undo = applyTheme(themeFor(appTheme, highContrast, reducedMotion), root);
  const tokens = gameTokensFor(appTheme, highContrast, reducedMotion);
  for (const key of Object.keys(GAME_VARS) as Array<keyof GameTokens>) {
    root.style.setProperty(GAME_VARS[key], tokens[key]);
  }
  // Shatranj keeps its painted backdrops; the other themes tint the code-drawn scenes.
  for (const key of Object.keys(BACKDROP_VARS) as Array<keyof typeof BACKDROP_VARS>) {
    if (theme.backdrop === null) root.style.removeProperty(BACKDROP_VARS[key]);
    else root.style.setProperty(BACKDROP_VARS[key], theme.backdrop[key]);
  }
  root.style.colorScheme = highContrast ? "dark" : theme.scheme;
  root.dataset.contrast = highContrast ? "high" : "normal";
  root.dataset.reducedMotion = reducedMotion ? "true" : "false";
  root.dataset.appTheme = theme.id;
  return () => {
    undo();
    for (const name of [...Object.values(GAME_VARS), ...Object.values(BACKDROP_VARS)]) {
      root.style.removeProperty(name);
    }
    root.style.removeProperty("color-scheme");
    delete root.dataset.contrast;
    delete root.dataset.reducedMotion;
    delete root.dataset.appTheme;
  };
};
