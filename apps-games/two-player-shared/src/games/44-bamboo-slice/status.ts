import type { MatchMode } from "@web-games/two-player-core";
import type { BambooView } from "@web-games/two-player-core/games/44-bamboo-slice";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { opponentName, winText } from "../../shell/seats";
import { text } from "./messages";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BambooView,
  playing: boolean,
  isBot: boolean,
  hint: string | null,
  mode: MatchMode = "friend",
): string => {
  // The bot half calls the person "Player" so the sentences still read.
  const them = isBot ? text.player : opponentName(mode, view.you);
  if (view.winner !== null || view.draw) {
    if (view.draw) return seatText.aDraw;
    return view.winner === view.you
      ? winText(mode, view.you)
      : fill(seatText.wins, { name: opponentName(mode, view.you) });
  }
  if (!playing) return text.getReady;
  const last = view.last;
  if (view.stage === "return" && last) {
    if (last.lost) return view.yourTurn ? text.outOfTime : fill(text.ranOut, { name: them });
    const n = last.cut.length;
    if (last.byYou) return n === 0 ? text.missed : n === 1 ? text.cutOne : text.cutTwo;
    return n === 0 ? fill(text.nameMissed, { name: them }) : n === 1 ? text.lostOne : text.lostTwo;
  }
  if (view.stage === "flight") return view.yourTurn ? text.away : text.incoming;
  if (view.yourTurn) return isBot ? text.botAiming : (hint ?? text.swipeStar);
  return isBot ? text.waitPlayer : fill(seatText.aiming, { name: them });
};
