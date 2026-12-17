import { imageUrl } from "../art/files";
import { baseCss } from "./base";
import { battleCss } from "./battle";
import { landscapeCss } from "./landscape";
import { screensCss } from "./screens";

const STYLE_ID = "cc-game-styles";

// The landscape rules come last: at equal specificity they win over the portrait ones above.
const gameCss = `${baseCss}${screensCss}${battleCss}${landscapeCss(imageUrl("key-art.webp"))}`;

export function injectGameStyles(
  doc: Pick<Document, "getElementById" | "createElement" | "head"> = document,
): void {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = gameCss;
  doc.head.appendChild(style);
}
