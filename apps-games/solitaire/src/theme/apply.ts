import { applyTheme } from "@web-games/kit";
import { faceStyle } from "./palette";
import { HIGH_CONTRAST_TABLE, kitTokens, tableThemeById } from "./themes";

export interface Appearance {
  readonly tableTheme: string;
  readonly cardFace: string;
  readonly highContrast: boolean;
}

export const effectiveTable = (a: Appearance) =>
  a.highContrast ? HIGH_CONTRAST_TABLE : tableThemeById(a.tableTheme);

/** CSS custom properties for the card colours; set on the app root. */
export const cardVars = (a: Appearance): Record<string, string> => {
  const face = faceStyle(a.cardFace, a.highContrast);
  return {
    "--card-face": face.card,
    "--card-shade": face.shade,
    "--card-edge": face.edge,
    "--card-ink": face.ink,
    "--suit-0": face.suits[0],
    "--suit-1": face.suits[1],
    "--suit-2": face.suits[2],
    "--suit-3": face.suits[3],
  };
};

export const applyAppearance = (
  a: Appearance,
  root: HTMLElement = document.documentElement,
): void => {
  const table = effectiveTable(a);
  applyTheme(kitTokens(table), root);
  root.style.setProperty("color-scheme", table.light ? "light" : "dark");
  document.body?.style.setProperty("background", table.base);
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", table.base);
};
