import { colorTitle } from "../a11y/labels";
import { t } from "../strings";
import { resultTitle } from "./ResultSheet";
import type { GameView } from "./view-types";

export const bannerText = (
  view: GameView,
  vsAi: boolean,
  name: string,
  humanWhite: boolean,
): string => {
  if (view.finished !== null) return resultTitle(view.finished, vsAi, humanWhite);
  if (view.paused) return t("game.paused");
  if (view.thinking) return t("game.thinking", { name });
  if (view.status.kind === "check") return t("game.check", { side: colorTitle(view.turn) });
  if (!vsAi) return t("game.turn", { side: colorTitle(view.turn) });
  return view.interactive ? t("game.yourMove") : t("game.waiting", { name });
};
