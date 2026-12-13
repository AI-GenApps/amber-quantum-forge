import { applyTheme } from "@web-games/kit";
import { labelColor } from "./contrast";
import type { Palette } from "./palettes";

/** Writes a palette to the root element: kit tokens plus the board and tile variables. */
export const applyPalette = (
  palette: Palette,
  reducedMotion: boolean,
  root: HTMLElement = document.documentElement,
): void => {
  applyTheme(palette.tokens, root);
  root.style.setProperty("--df-board", palette.board);
  root.style.setProperty("--df-cell", palette.cell);
  root.style.setProperty("--df-edge", palette.tileEdge);
  root.style.setProperty("--df-ember", palette.ember);
  palette.tiers.forEach((bg, index) => {
    root.style.setProperty(`--df-t${index + 1}`, bg);
    root.style.setProperty(`--df-l${index + 1}`, labelColor(bg));
  });
  root.dataset.palette = palette.id;
  root.dataset.reducedMotion = reducedMotion ? "true" : "false";
  const meta = root.ownerDocument.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", palette.tokens.colorBackground ?? "#1F1236");
};
