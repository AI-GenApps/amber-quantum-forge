import { baseCss } from "./base";
import { battleCss } from "./battle";
import { screensCss } from "./screens";

const STYLE_ID = "cc-game-styles";

export const gameCss = `${baseCss}${screensCss}${battleCss}`;

export function injectGameStyles(
  doc: Pick<Document, "getElementById" | "createElement" | "head"> = document,
): void {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = gameCss;
  doc.head.appendChild(style);
}
