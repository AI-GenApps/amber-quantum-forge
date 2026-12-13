import { baseCss, HIT_SELECTOR } from "./styles-base";
import { boardCss } from "./styles-board";
import { clockCss } from "./styles-clock";
import { gameCss as gameLayoutCss } from "./styles-game";
import { onlineCss } from "./styles-online";
import { quickstartCss } from "./styles-quickstart";
import { screenCss } from "./styles-screens";
import { settingsCss } from "./styles-settings";
import { studioCss } from "./styles-studio";

const GAME_STYLE_ID = "ch-game-styles";

export { HIT_SELECTOR };

export const gameCss = `${baseCss}${boardCss}${screenCss}${gameLayoutCss}${clockCss}${onlineCss}${settingsCss}${studioCss}${quickstartCss}`;

export interface StyleHost {
  readonly head: Pick<HTMLElement, "appendChild">;
  createElement(tag: "style"): HTMLStyleElement;
  getElementById?(id: string): HTMLElement | null;
}

export const injectGameStyles = (doc: StyleHost = document): boolean => {
  if (doc.getElementById?.(GAME_STYLE_ID)) return false;
  const style = doc.createElement("style");
  style.id = GAME_STYLE_ID;
  style.textContent = gameCss;
  doc.head.appendChild(style);
  return true;
};
