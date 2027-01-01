import type { BladeTossView } from "@web-games/two-player-core/games/113-blade-toss";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { playText } from "../messages/play";
import { text } from "./messages";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BladeTossView,
  playing: boolean,
  isBot: boolean,
  rival: string,
  me: string = seatText.you,
): string => {
  if (view.winner !== null || view.draw) {
    if (view.draw) return seatText.aDraw;
    if (view.winner !== view.you) return fill(seatText.wins, { name: rival });
    return me === seatText.you ? seatText.youWin : fill(seatText.wins, { name: me });
  }
  if (!playing) return playText.getReady;
  if (isBot) return view.ready ? text.botHas : text.botAway;
  if (view.ready) return text.slide;
  return view.me.blade.mode === "flight" ? text.away : text.reloading;
};
