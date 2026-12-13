import { ELEMENTS } from "@web-games/element-forge-core";
import { t } from "../strings";

export interface ShareFacts {
  readonly tier: number;
  readonly score: number;
  readonly moves: number;
  /** UTC date of a daily board, or null for a classic game. */
  readonly date: string | null;
}

/** The text a player shares after a game. It names the element, never a store link or a number-tile. */
export const shareText = (facts: ShareFacts): string => {
  const name = ELEMENTS[facts.tier]?.name ?? ELEMENTS[0]?.name ?? "";
  return facts.date
    ? t("game.shareDaily", { date: facts.date, name, score: facts.score, moves: facts.moves })
    : t("game.shareClassic", { name, score: facts.score, moves: facts.moves });
};
