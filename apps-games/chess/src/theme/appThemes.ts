import type { ThemeTokens } from "@web-games/kit";
import { DEFAULT_BOARD_THEME, DEFAULT_PIECE_SET } from "../board/cosmetics";
import { FONT_BODY, FONT_DISPLAY } from "./fonts";
import { PALETTE } from "./palette";

/**
 * The interface (app) themes. Shatranj Royale is the default and the original look; the other
 * three come from the design directions A (Tournament Hall), B (Midnight Arena) and C (Paper
 * Edition). High contrast is a separate accessibility override that wins over every theme.
 */
export const APP_THEME_IDS = ["shatranj", "tournament-hall", "midnight", "paper"] as const;
export type AppThemeId = (typeof APP_THEME_IDS)[number];
export const DEFAULT_APP_THEME: AppThemeId = "shatranj";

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

export interface AppTheme {
  readonly id: AppThemeId;
  readonly name: string;
  readonly scheme: "dark" | "light";
  readonly tokens: Readonly<ThemeTokens>;
  readonly game: ThemeGameColors;
  /** `null` keeps the bundled painted backdrops (Shatranj only); the others use code scenes. */
  readonly backdrop: BackdropTint | null;
  /** The free board and piece set this theme switches on. */
  readonly board: string;
  readonly pieces: string;
  readonly statusBar: { readonly color: string; readonly style: "light-text" | "dark-text" };
}

const BASE = {
  fontBody: FONT_BODY,
  fontDisplay: FONT_DISPLAY,
  radiusSm: "8px",
  radiusMd: "14px",
  radiusLg: "20px",
  space: "8px",
  durationFast: "120ms",
  durationBase: "240ms",
} as const;

const SHATRANJ: AppTheme = {
  id: "shatranj",
  name: "Shatranj Royale",
  scheme: "dark",
  tokens: {
    ...BASE,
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
    shadowRaised: "0 12px 30px rgba(6, 5, 24, 0.5)",
  },
  game: {
    saffron: PALETTE.saffron,
    jade: PALETTE.jade,
    gold: PALETTE.gold,
    goldLight: PALETTE.goldLight,
    ivory: PALETTE.ivory,
    indigo: PALETTE.indigo,
    edge: PALETTE.edge,
    groundRgb: "23, 21, 58",
    shadowRgb: "6, 5, 24",
    accentRgb: "242, 169, 59",
    shadowBoard: "0.55",
    shadowCard: "0.5",
    discLight: "#3A367F",
    discDark: PALETTE.panel,
    emblemField: "#34307F",
    whiteFill: "#F7EFD9",
    blackFill: "#2A2672",
    blackStroke: "#F0D49A",
    clockLow: "#7A1208",
    swatch: "#8E8AB8",
  },
  backdrop: null,
  board: DEFAULT_BOARD_THEME,
  pieces: DEFAULT_PIECE_SET,
  statusBar: { color: PALETTE.indigo, style: "light-text" },
};

const HALL: AppTheme = {
  id: "tournament-hall",
  name: "Tournament Hall",
  scheme: "dark",
  tokens: {
    ...BASE,
    colorBackground: "#0F2A22",
    colorSurface: "#163A2F",
    colorSurfaceRaised: "#1E4A3C",
    colorText: "#F3EAD3",
    colorTextMuted: "#B9C4B4",
    colorAccent: "#D9B56C",
    colorAccentText: "#0F2A22",
    colorDanger: "#FF9A85",
    colorSuccess: "#8FE0B5",
    colorOverlay: "rgba(5, 20, 15, 0.8)",
    colorBorder: "#2B5446",
    colorFocus: "#F0D49A",
    colorStarOn: "#D9B56C",
    colorStarOff: "#7FA391",
    shadowRaised: "0 10px 30px rgba(0, 0, 0, 0.45)",
  },
  game: {
    saffron: "#D9B56C",
    jade: "#2B5446",
    gold: "#B08D4A",
    goldLight: "#F0D49A",
    ivory: "#F3EAD3",
    indigo: "#0F2A22",
    edge: "#7BA592",
    groundRgb: "15, 42, 34",
    shadowRgb: "0, 0, 0",
    accentRgb: "217, 181, 108",
    shadowBoard: "0.45",
    shadowCard: "0.4",
    discLight: "#2B5446",
    discDark: "#163A2F",
    emblemField: "#1E4A3C",
    whiteFill: "#FFF8E8",
    blackFill: "#1B1410",
    blackStroke: "#F0D49A",
    clockLow: "#7A1208",
    swatch: "#8FA696",
  },
  backdrop: { top: "#163A2F", bottom: "#0F2A22", accent: "#D9B56C" },
  board: "tournament-hall",
  pieces: "tournament-hall",
  statusBar: { color: "#0F2A22", style: "light-text" },
};

const MIDNIGHT: AppTheme = {
  id: "midnight",
  name: "Midnight Arena",
  scheme: "dark",
  tokens: {
    ...BASE,
    colorBackground: "#0B0D12",
    colorSurface: "#161A23",
    colorSurfaceRaised: "#2A3142",
    colorText: "#E8ECF3",
    colorTextMuted: "#9AA3B6",
    colorAccent: "#C6F24E",
    colorAccentText: "#0B0D12",
    colorDanger: "#FF8A7A",
    colorSuccess: "#7FE0A8",
    colorOverlay: "rgba(3, 4, 8, 0.8)",
    colorBorder: "#2A3142",
    colorFocus: "#E1FF8A",
    colorStarOn: "#C6F24E",
    colorStarOff: "#7A849A",
    shadowRaised: "0 12px 30px rgba(0, 0, 0, 0.6)",
  },
  game: {
    saffron: "#C6F24E",
    jade: "#3D4A60",
    gold: "#9DBE3A",
    goldLight: "#E1FF8A",
    ivory: "#E8ECF3",
    indigo: "#0B0D12",
    edge: "#7B87A3",
    groundRgb: "11, 13, 18",
    shadowRgb: "0, 0, 0",
    accentRgb: "198, 242, 78",
    shadowBoard: "0.6",
    shadowCard: "0.5",
    discLight: "#2A3142",
    discDark: "#161A23",
    emblemField: "#2A3142",
    whiteFill: "#FFFFFF",
    blackFill: "#0B0D12",
    blackStroke: "#C9D2DE",
    clockLow: "#7A1208",
    swatch: "#8793AB",
  },
  backdrop: { top: "#161A23", bottom: "#0B0D12", accent: "#C6F24E" },
  board: "midnight-arena",
  pieces: "midnight-arena",
  statusBar: { color: "#0B0D12", style: "light-text" },
};

const PAPER: AppTheme = {
  id: "paper",
  name: "Paper Edition",
  scheme: "light",
  tokens: {
    ...BASE,
    colorBackground: "#F4EFE4",
    colorSurface: "#FBF8F1",
    colorSurfaceRaised: "#E9DFC9",
    colorText: "#1C1A17",
    colorTextMuted: "#5E574C",
    colorAccent: "#B3380A",
    colorAccentText: "#FBF8F1",
    colorDanger: "#A31D0E",
    colorSuccess: "#2F6B3A",
    colorOverlay: "rgba(28, 26, 23, 0.55)",
    colorBorder: "#1C1A17",
    colorFocus: "#7C2606",
    colorStarOn: "#B3380A",
    colorStarOff: "#857D6E",
    shadowRaised: "0 8px 22px rgba(60, 45, 20, 0.22)",
  },
  game: {
    saffron: "#B3380A",
    jade: "#CDBF9F",
    gold: "#8C8476",
    goldLight: "#CDBF9F",
    ivory: "#FBF8F1",
    indigo: "#1C1A17",
    edge: "#857D6E",
    groundRgb: "244, 239, 228",
    shadowRgb: "60, 45, 20",
    accentRgb: "179, 56, 10",
    shadowBoard: "0.22",
    shadowCard: "0.16",
    discLight: "#E9DFC9",
    discDark: "#CDBF9F",
    emblemField: "#3A352E",
    whiteFill: "#FBF8F1",
    blackFill: "#1C1A17",
    blackStroke: "#FBF8F1",
    clockLow: "#FFE3A3",
    swatch: "#A89F8B",
  },
  backdrop: { top: "#FBF8F1", bottom: "#F4EFE4", accent: "#8C8476" },
  board: "paper-edition",
  pieces: "paper-edition",
  statusBar: { color: "#F4EFE4", style: "dark-text" },
};

export const APP_THEMES: readonly AppTheme[] = [SHATRANJ, HALL, MIDNIGHT, PAPER];

export const isAppThemeId = (value: unknown): value is AppThemeId =>
  typeof value === "string" && (APP_THEME_IDS as readonly string[]).includes(value);

export const appThemeOf = (id: string): AppTheme =>
  APP_THEMES.find((theme) => theme.id === id) ?? SHATRANJ;

/** High contrast wins over every app theme and keeps the original (Shatranj) dark ground. */
export const effectiveAppTheme = (id: string, highContrast: boolean): AppTheme =>
  highContrast ? SHATRANJ : appThemeOf(id);
