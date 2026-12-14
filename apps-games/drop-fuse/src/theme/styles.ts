import { baseCss } from "./styles-base";
import { boardCss } from "./styles-board";
import { chainCss } from "./styles-chain";
import { screensCss } from "./styles-screens";

const GAME_STYLE_ID = "df-game-styles";

const gameCss = `${baseCss}${boardCss}${screensCss}${chainCss}`;

/** Adds the game stylesheet once, after the kit's so the game can refine the primitives. */
export const injectGameStyles = (doc: Document = document): boolean => {
  if (doc.getElementById(GAME_STYLE_ID)) return false;
  const style = doc.createElement("style");
  style.id = GAME_STYLE_ID;
  style.textContent = gameCss;
  doc.head.appendChild(style);
  return true;
};
