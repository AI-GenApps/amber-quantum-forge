import type { AppThemeId, ThemeTypography } from "./appThemeTypes";
import { FONT_STACKS, type ThemeFonts } from "./fonts";

/** Faces and heading treatment per app theme, taken from the design mockups. */
export const THEME_FONTS: Readonly<Record<AppThemeId, ThemeFonts>> = {
  shatranj: {
    display: FONT_STACKS.Cinzel,
    body: FONT_STACKS.Inter,
    mono: FONT_STACKS["JetBrains Mono"],
  },
  "tournament-hall": {
    display: FONT_STACKS.Fraunces,
    body: FONT_STACKS.Inter,
    mono: FONT_STACKS["JetBrains Mono"],
  },
  midnight: {
    display: FONT_STACKS["Space Grotesk"],
    body: FONT_STACKS["Space Grotesk"],
    mono: FONT_STACKS["JetBrains Mono"],
  },
  paper: {
    display: FONT_STACKS.Newsreader,
    body: FONT_STACKS.Inter,
    mono: FONT_STACKS["IBM Plex Mono"],
  },
};

export const THEME_TYPE: Readonly<Record<AppThemeId, ThemeTypography>> = {
  shatranj: {
    track: "1",
    headCase: "uppercase",
    headStyle: "normal",
    headWeight: "700",
    headScale: "1",
    btnCase: "uppercase",
    btnStyle: "normal",
    btnWeight: "700",
    btnScale: "1",
  },
  "tournament-hall": {
    track: "0.12",
    headCase: "none",
    headStyle: "normal",
    headWeight: "700",
    headScale: "1.12",
    btnCase: "none",
    btnStyle: "normal",
    btnWeight: "700",
    btnScale: "1.1",
  },
  midnight: {
    track: "0.7",
    headCase: "uppercase",
    headStyle: "normal",
    headWeight: "700",
    headScale: "1",
    btnCase: "none",
    btnStyle: "normal",
    btnWeight: "700",
    btnScale: "1.1",
  },
  paper: {
    track: "0",
    headCase: "none",
    headStyle: "italic",
    headWeight: "500",
    headScale: "1.25",
    btnCase: "none",
    btnStyle: "italic",
    btnWeight: "500",
    btnScale: "1.2",
  },
};

export const fontTokens = (id: AppThemeId) => ({
  fontBody: THEME_FONTS[id].body,
  fontDisplay: THEME_FONTS[id].display,
});
