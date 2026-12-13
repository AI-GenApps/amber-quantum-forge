import { baseCss } from "./styles-base";
import { boardCss } from "./styles-board";
import { gameCss } from "./styles-game";

export const GAME_STYLE_ID = "mt-game-styles";

export const gameStyles = `${baseCss}${boardCss}${gameCss}`;

/** Adds the game's stylesheet to `<head>` once (the kit's own is added by `injectKitStyles`). */
export const injectGameStyles = (doc: Document = document): boolean => {
  if (doc.getElementById(GAME_STYLE_ID)) return false;
  const style = doc.createElement("style");
  style.id = GAME_STYLE_ID;
  style.textContent = gameStyles;
  doc.head.appendChild(style);
  return true;
};
