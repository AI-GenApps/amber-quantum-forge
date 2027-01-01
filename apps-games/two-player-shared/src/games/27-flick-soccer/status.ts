import type { MatchMode, Seat } from "@web-games/two-player-core";
import { type FlickView, MIN_PULL } from "@web-games/two-player-core/games/27-flick-soccer";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { sideName, winText } from "../../shell/seats";
import { text } from "./messages";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: FlickView,
  playing: boolean,
  isBot: boolean,
  hint: string | null,
  mode: MatchMode = "friend",
): string => {
  const other: Seat = view.you === "p1" ? "p2" : "p1";
  if (view.over) {
    if (view.winner === "draw") return seatText.aDraw;
    return winText(mode, view.winner as Seat);
  }
  if (!playing) return text.getReady;
  if (view.scored !== null) return fill(text.goalFor, { name: sideName(mode, view.scored) });
  if (view.phase === "slide") return text.sliding;
  if (view.phase === "beat") return view.myTurn ? text.settled : text.settledNext;
  if (!view.myTurn)
    return isBot ? text.waitPlayer : fill(seatText.aiming, { name: sideName(mode, other) });
  if (isBot) return text.botAiming;
  if (view.pull) {
    return Math.hypot(view.pull.dx, view.pull.dy) >= MIN_PULL ? text.letGo : text.pullFurther;
  }
  return hint ?? text.pullDisc;
};
