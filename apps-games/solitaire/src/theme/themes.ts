import type { ThemeTokens } from "@web-games/kit";
import { PALETTE } from "./palette";

export interface TableTheme {
  readonly id: string;
  readonly name: string;
  readonly base: string;
  readonly raised: string;
  readonly shadow: string;
  readonly text: string;
  readonly muted: string;
  readonly border: string;
  readonly light: boolean;
}

export const TABLE_THEME_DEFS: readonly TableTheme[] = [
  {
    id: "lamplit-teal",
    name: "Lamplit Teal",
    base: PALETTE.deepTeal,
    raised: PALETTE.tealCloth,
    shadow: PALETTE.tealShadow,
    text: PALETTE.linen,
    muted: PALETTE.mist,
    border: "#5E8B93",
    light: false,
  },
  {
    id: "plum-velvet",
    name: "Plum Velvet",
    base: "#2A1636",
    raised: "#3F2552",
    shadow: "#1B0E24",
    text: PALETTE.linen,
    muted: "#C9B8D6",
    border: "#8C6AA6",
    light: false,
  },
  {
    id: "slate-linen",
    name: "Slate Linen",
    base: "#1F262E",
    raised: "#313B46",
    shadow: "#141A20",
    text: PALETTE.linen,
    muted: "#B4C0CB",
    border: "#6F8296",
    light: false,
  },
  {
    id: "walnut-dusk",
    name: "Walnut Dusk",
    base: "#2B1D14",
    raised: "#43301F",
    shadow: "#1B120C",
    text: PALETTE.linen,
    muted: "#D3BFA8",
    border: "#8E6C4A",
    light: false,
  },
  {
    id: "paper-day",
    name: "Paper Day",
    base: "#E9E1CF",
    raised: "#F6F0E2",
    shadow: "#D5CBB2",
    text: PALETTE.ink,
    muted: "#4A4F5E",
    border: "#6D6A5C",
    light: true,
  },
];

export const tableThemeById = (id: string): TableTheme =>
  TABLE_THEME_DEFS.find((theme) => theme.id === id) ?? (TABLE_THEME_DEFS[0] as TableTheme);

export const HIGH_CONTRAST_TABLE: TableTheme = {
  id: "high-contrast",
  name: "High contrast",
  base: "#000000",
  raised: "#12161C",
  shadow: "#000000",
  text: "#FFFFFF",
  muted: "#E2E2E2",
  border: "#FFFFFF",
  light: false,
};

export const FONT_BODY = '"Figtree", system-ui, sans-serif';
export const FONT_DISPLAY = '"Young Serif", Georgia, serif';

export const kitTokens = (theme: TableTheme): ThemeTokens => ({
  colorBackground: theme.base,
  colorSurface: theme.raised,
  colorSurfaceRaised: theme.shadow,
  colorText: theme.text,
  colorTextMuted: theme.muted,
  colorAccent: PALETTE.brass,
  colorAccentText: PALETTE.ink,
  colorDanger: theme.light ? "#A22B1B" : PALETTE.rust,
  colorSuccess: theme.light ? "#1F6B45" : PALETTE.moss,
  colorOverlay: theme.light ? "rgba(30, 34, 48, 0.55)" : "rgba(5, 14, 17, 0.72)",
  colorBorder: theme.border,
  colorFocus: theme.light ? "#0B5CAD" : PALETTE.tide,
  colorStarOn: theme.light ? PALETTE.brassDeep : PALETTE.brassLight,
  colorStarOff: theme.light ? "#8F8A78" : "#4B666B",
  fontBody: FONT_BODY,
  fontDisplay: FONT_DISPLAY,
  radiusSm: "6px",
  radiusMd: "12px",
  radiusLg: "20px",
  space: "8px",
  shadowRaised: "0 6px 18px rgba(0, 0, 0, 0.35)",
  durationFast: "120ms",
  durationBase: "200ms",
});
