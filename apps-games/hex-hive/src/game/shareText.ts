import { tierName } from "@web-games/hex-hive-core";
import { GAME_TITLE } from "../brand";
import type { Outcome } from "./session";

const points = (value: number): string => value.toLocaleString("en-US");

/** Plain-text brag for the OS share sheet; no links, no tracking. */
export const shareText = (
  outcome: Pick<Outcome, "mode" | "date" | "score" | "bestTier" | "moves" | "won">,
): string => {
  const top = `${tierName(outcome.bestTier)} (tier ${outcome.bestTier})`;
  const head =
    outcome.mode === "daily" && outcome.date ? `${GAME_TITLE} daily ${outcome.date}` : GAME_TITLE;
  const crown = outcome.won ? " I made the Queen." : "";
  return `${head}: ${points(outcome.score)} points, top tile ${top}, ${outcome.moves} moves.${crown}`;
};

/** The share text of a finished daily board (only the score and streak are kept for it). */
export const dailyShareText = (date: string, score: number, streak: number): string =>
  `${GAME_TITLE} daily ${date}: ${points(score)} points. Streak ${streak}.`;
