import type { MatchMode } from "@web-games/two-player-core";
import type { PoolView } from "@web-games/two-player-core/games/36-pool-8";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { sideName, sideText } from "../../shell/seats";
import { text } from "./messages";

/** The line under the table: what this seat should do, or what just happened. */
export const statusOf = (view: PoolView, mode: MatchMode, isBot: boolean): string => {
  const other = view.you === "p1" ? "p2" : "p1";
  const rival = sideName(mode, other);
  if (view.stage === "over") {
    if (view.draw) return text.level;
    const mine = view.winner === view.you;
    if (view.ending === "black-won")
      return mine
        ? sideText(mode, view.you, text.blackYouWin, text.blackWins)
        : fill(text.pottedBlack, { name: rival });
    if (view.ending === "cap")
      return mine
        ? sideText(mode, view.you, text.fewerYouWin, text.fewerWins)
        : fill(text.hasFewer, { name: rival });
    return mine ? fill(text.lostBlack, { name: rival }) : text.tooSoon;
  }
  if (view.stage === "beat" && view.last) {
    const who = view.last.seat === view.you ? sideName(mode, view.you) : rival;
    if (view.last.foul) {
      const fouls: Readonly<Record<string, string>> = text.fouls;
      return fill(text.foul, { reason: fouls[view.last.foul] ?? view.last.foul });
    }
    return fill(view.last.kept ? text.shootsAgain : text.missed, { name: who });
  }
  if (view.stage === "roll") return text.rolling;
  if (!view.yourTurn)
    return view.stage === "place"
      ? fill(text.places, { name: rival })
      : fill(seatText.aiming, { name: rival });
  if (isBot) return text.botPlays;
  if (view.stage === "place") return text.dragCue;
  if (view.aim?.armed) return text.lift;
  return view.aim ? text.pullFurther : text.pullFromCue;
};
