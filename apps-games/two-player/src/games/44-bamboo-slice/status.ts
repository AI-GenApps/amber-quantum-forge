import type { MatchMode } from "@web-games/two-player-core";
import type { BambooView } from "@web-games/two-player-core/games/44-bamboo-slice";
import { opponentName, sideSays } from "../../shell/seats";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BambooView,
  playing: boolean,
  isBot: boolean,
  hint: string | null,
  mode: MatchMode = "friend",
): string => {
  // The bot half calls the person "Player" so the sentences still read.
  const them = isBot ? "Player" : opponentName(mode, view.you);
  if (view.winner !== null || view.draw) {
    if (view.draw) return "A draw";
    return view.winner === view.you
      ? sideSays(mode, view.you, "win", "wins")
      : `${opponentName(mode, view.you)} wins`;
  }
  if (!playing) return "Get ready";
  const last = view.last;
  if (view.stage === "return" && last) {
    if (last.lost) return view.yourTurn ? "Out of time" : `${them} ran out of time`;
    const n = last.cut.length;
    if (last.byYou) return n === 0 ? "Missed" : n === 1 ? "Cut one cane" : "Cut two canes";
    return n === 0 ? `${them} missed` : n === 1 ? "Lost one cane" : "Lost two canes";
  }
  if (view.stage === "flight") return view.yourTurn ? "Star away" : "Incoming";
  if (view.yourTurn) return isBot ? "Bot is aiming" : (hint ?? "Swipe up from the star");
  return isBot ? "Wait for the player" : `${them} is aiming`;
};
