import type { MatchMode, Seat } from "@web-games/two-player-core";
import type { BowView } from "@web-games/two-player-core/games/50-bow-rush";
import { opponentName, sideSays } from "../../shell/seats";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BowView,
  playing: boolean,
  isBot: boolean,
  mode: MatchMode,
  seat: Seat,
): string => {
  if (view.winner !== null)
    return view.winner === view.you
      ? sideSays(mode, seat, "reached the goal", "reached the goal")
      : `${opponentName(mode, seat)} got there first`;
  if (!playing) return "Get ready";
  if (isBot) return "Bot shoots here";
  if (view.locked) return "Too quick: hold a little longer";
  if (view.loaded) return "Loaded: lift to fire";
  if (view.drawing) return "Keep holding";
  if (view.arrow) return "Away!";
  return "Slide, hold, lift";
};
