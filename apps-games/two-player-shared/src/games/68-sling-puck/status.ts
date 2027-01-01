import type { MatchMode } from "@web-games/two-player-core";
import type { SlingView } from "@web-games/two-player-core/games/68-sling-puck";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { opponentName, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text } from "./messages";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: SlingView,
  playing: boolean,
  isBot: boolean,
  hint: string | null,
  mode: MatchMode = "friend",
): string => {
  // The bot half calls the person "Player" so the sentences still read.
  const them = isBot ? playText.player : opponentName(mode, view.you);
  if (view.winner !== null || view.draw) {
    if (view.draw) return seatText.aDraw;
    return view.winner === view.you
      ? winText(mode, view.you)
      : fill(seatText.wins, { name: opponentName(mode, view.you) });
  }
  if (!playing) return playText.getReady;
  if (view.stage === "slide") return text.sliding;
  if (view.stage === "beat") {
    if (view.last?.skipped)
      return view.yourTurn ? text.outOfTime : fill(text.ranOut, { name: them });
    return view.yourTurn ? text.settled : text.settledYours;
  }
  if (!view.yourTurn) return isBot ? playText.waitForPlayer : fill(seatText.aiming, { name: them });
  if (isBot) return playText.botAiming;
  if (view.held) return view.held.armed ? text.letGo : text.pull;
  return hint ?? text.pullAndLetGo;
};
