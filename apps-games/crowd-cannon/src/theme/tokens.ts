import type { ThemeTokens } from "@web-games/kit";
import { PALETTE } from "../brand";

/** Kit theme tokens built from the brand palette. */
export const THEME_TOKENS: ThemeTokens = {
  fontBody: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  fontDisplay: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif',
  radiusSm: "8px",
  radiusMd: "14px",
  radiusLg: "22px",
  space: "8px",
  shadowRaised: "0 6px 16px rgba(0, 0, 0, 0.45)",
  durationFast: "120ms",
  durationBase: "240ms",
  colorBackground: PALETTE.night,
  colorSurface: PALETTE.nightRaised,
  colorSurfaceRaised: "#252B63",
  colorText: PALETTE.text,
  colorTextMuted: PALETTE.textMuted,
  colorAccent: PALETTE.warm,
  colorAccentText: PALETTE.ink,
  colorDanger: PALETTE.danger,
  colorSuccess: PALETTE.cool,
  colorOverlay: "rgba(7, 9, 32, 0.7)",
  colorBorder: "#3A4190",
  colorFocus: PALETTE.cool,
  colorStarOn: PALETTE.warm,
  colorStarOff: "#3A4190",
};
