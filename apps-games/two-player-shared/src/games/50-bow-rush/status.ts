import type { MatchMode, Seat } from "@web-games/two-player-core";
import type { BowView } from "@web-games/two-player-core/games/50-bow-rush";
import { fill } from "../../i18n";
import { opponentName, sideText } from "../../shell/seats";
import { text } from "./messages";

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
      ? sideText(mode, seat, text.youReached, text.reached)
      : fill(text.gotFirst, { name: opponentName(mode, seat) });
  if (!playing) return text.getReady;
  if (isBot) return text.botShoots;
  if (view.locked) return text.tooQuick;
  if (view.loaded) return text.loaded;
  if (view.drawing) return text.holding;
  if (view.arrow) return text.away;
  return text.slide;
};
