import { tierName } from "../board/tiers";
import { GAME_TITLE } from "../brand";
import type { RunSummary } from "../state/actions";
import { t } from "../strings";

/** The text a player shares after a game. Contains no link: the game has no public page yet. */
export const shareText = (summary: RunSummary): string => {
  const base = {
    title: GAME_TITLE,
    score: summary.score,
    name: tierName(summary.highest),
    tier: summary.highest,
    chain: summary.bestChain,
  };
  return summary.mode === "daily" && summary.date
    ? t("share.daily", { ...base, date: summary.date })
    : t("share.classic", base);
};
