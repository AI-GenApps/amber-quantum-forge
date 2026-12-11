import type { ThemeTokens } from "@web-games/kit";
import type { ThemeFonts } from "./fonts";

export const APP_THEME_IDS = ["shatranj", "tournament-hall", "midnight", "paper"] as const;
export type AppThemeId = (typeof APP_THEME_IDS)[number];

/** Colours the code-drawn art, shadows and washes use; each becomes a `--ch-*` variable. */
export interface ThemeGameColors {
  /** Accent as the art draws it (rings, beads, diamonds). */
  readonly saffron: string;
  /** Ground of the promotion buttons. */
  readonly jade: string;
  readonly gold: string;
  readonly goldLight: string;
  /** The pale colour of the art (a white king). */
  readonly ivory: string;
  /** The dark colour of the art and the portrait frames. */
  readonly indigo: string;
  /** Control edges: toggle tracks and other 3:1 outlines. */
  readonly edge: string;
  /** "r, g, b" of the page ground, for translucent washes. */
  readonly groundRgb: string;
  readonly shadowRgb: string;
  readonly accentRgb: string;
  /** Alpha of the board frame shadow and of the card shadows. */
  readonly shadowBoard: string;
  readonly shadowCard: string;
  /** Medallion discs of the white and black side and the home emblem field. */
  readonly discLight: string;
  readonly discDark: string;
  readonly emblemField: string;
  readonly whiteFill: string;
  readonly blackFill: string;
  readonly blackStroke: string;
  /** Low clock on the accent coloured active panel. */
  readonly clockLow: string;
  /** Backdrop of the piece swatches in settings. */
  readonly swatch: string;
}

/** Gradient and glow of the code-drawn backdrop scenes. */
export interface BackdropTint {
  readonly top: string;
  readonly bottom: string;
  readonly accent: string;
}

/** How headings, names and buttons are set in a theme's display face. */
export interface ThemeTypography {
  /** Multiplies every letter-spacing the Shatranj look uses; 0 sets text tight. */
  readonly track: string;
  readonly headCase: "uppercase" | "none";
  readonly headStyle: "normal" | "italic";
  readonly headWeight: string;
  /** Scales heading and title sizes, since faces differ in x-height. */
  readonly headScale: string;
  readonly btnCase: "uppercase" | "none";
  readonly btnStyle: "normal" | "italic";
  readonly btnWeight: string;
  readonly btnScale: string;
}

export interface AppTheme {
  readonly id: AppThemeId;
  readonly name: string;
  readonly scheme: "dark" | "light";
  readonly tokens: Readonly<ThemeTokens>;
  /** Display, body and clock faces; the display and body stacks are also in `tokens`. */
  readonly fonts: ThemeFonts;
  readonly type: ThemeTypography;
  readonly game: ThemeGameColors;
  /** `null` keeps the bundled painted backdrops (Shatranj only); the others use code scenes. */
  readonly backdrop: BackdropTint | null;
  /** The free board and piece set this theme switches on. */
  readonly board: string;
  readonly pieces: string;
  readonly statusBar: { readonly color: string; readonly style: "light-text" | "dark-text" };
}
