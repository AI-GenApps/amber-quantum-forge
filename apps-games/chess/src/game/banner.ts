import { colorTitle } from "../a11y/labels";
import type { PlayerNames } from "../save/types";
import { t } from "../strings";
import { nameOfColor } from "./names";
import { resultTitle } from "./ResultSheet";
import type { GameView } from "./view-types";

export const bannerText = (
  view: GameView,
  vsAi: boolean,
  name: string,
  humanWhite: boolean,
  names: PlayerNames | null = null,
): string => {
  if (view.finished !== null) return resultTitle(view.finished, vsAi, humanWhite, names);
  if (view.paused) return t("game.paused");
  if (view.thinking) return t("game.thinking", { name });
  if (names !== null && !vsAi) {
    const who = nameOfColor(names, view.turn);
    return view.status.kind === "check"
      ? t("game.checkNamed", { name: who })
      : t("game.turnNamed", { name: who });
  }
  if (view.status.kind === "check") return t("game.check", { side: colorTitle(view.turn) });
  if (!vsAi) return t("game.turn", { side: colorTitle(view.turn) });
  return view.interactive ? t("game.yourMove") : t("game.waiting", { name });
};
