import { hiveStatusCss } from "./hive-status";
import { baseCss } from "./styles-base";
import { boardCss } from "./styles-board";

const GAME_STYLE_ID = "hh-game-styles";

export const gameCss = `${baseCss}${boardCss}${hiveStatusCss}`;

export interface StyleHost {
  readonly head: Pick<HTMLElement, "appendChild">;
  createElement(tag: "style"): HTMLStyleElement;
  getElementById?(id: string): HTMLElement | null;
}

/** Adds the game stylesheet once; true when this call added it. */
export const injectGameStyles = (doc: StyleHost = document): boolean => {
  if (doc.getElementById?.(GAME_STYLE_ID)) return false;
  const style = doc.createElement("style");
  style.id = GAME_STYLE_ID;
  style.textContent = gameCss;
  doc.head.appendChild(style);
  return true;
};
