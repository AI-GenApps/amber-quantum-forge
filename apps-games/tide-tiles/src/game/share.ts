import { tileName } from "../a11y/labels";
import { t } from "../strings";
import type { RunResult } from "./types";

/** Plain text for the share sheet; no links, no tracking. */
export const shareText = (result: RunResult): string => {
  const base = {
    score: result.score,
    name: tileName(result.tier),
    swipes: result.swipes,
  };
  return result.mode === "daily" && result.date !== null
    ? t("game.shareDaily", { ...base, date: result.date })
    : t("game.shareClassic", base);
};
