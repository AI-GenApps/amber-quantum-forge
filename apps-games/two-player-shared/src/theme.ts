import { applyTheme, neutralTheme, type ThemeTokens } from "@web-games/kit";

/** Original palette: ink-blue night, coral for seat 1, teal for seat 2, butter for highlights. */
export const PALETTE = {
  ink: "#14162B",
  inkRaised: "#23264A",
  inkSurface: "#1B1E3A",
  paper: "#F4F1FA",
  mist: "#A9ABCB",
  coral: "#FF6B57",
  teal: "#2EC4B6",
  butter: "#FFD166",
  line: "#363A6B",
} as const;

const TOKENS: Readonly<ThemeTokens> = {
  ...neutralTheme,
  colorBackground: PALETTE.ink,
  colorSurface: PALETTE.inkSurface,
  colorSurfaceRaised: PALETTE.inkRaised,
  colorText: PALETTE.paper,
  colorTextMuted: PALETTE.mist,
  colorAccent: PALETTE.butter,
  colorAccentText: PALETTE.ink,
  colorDanger: PALETTE.coral,
  colorSuccess: PALETTE.teal,
  colorBorder: PALETTE.line,
  colorFocus: PALETTE.butter,
  fontBody: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  fontDisplay: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
};

export const installTheme = (): (() => void) => applyTheme(TOKENS);
