import type { PuttView, ShotRecord } from "@web-games/two-player-core/games/8-putt-shot";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { text } from "./messages";
import type { PuttWords } from "./skin";

/** What the seat calls itself and the other seat: "You" and "Rival", or "Bot" and "Player". */
export interface Names {
  readonly own: string;
  readonly rival: string;
}

const resultText = (last: ShotRecord, who: string, you: boolean): string => {
  switch (last.end) {
    case "holed":
      return you ? text.youHoled : fill(text.holed, { name: who });
    case "out":
      return fill(text.outOfBounds, { name: who });
    case "timeout":
      return you ? text.outOfTime : fill(text.ranOut, { name: who });
    default:
      if (last.lip) return fill(text.lipped, { name: who });
      return you ? text.atRest : fill(text.nameAtRest, { name: who });
  }
};

/** One line that tells the seat what is going on. */
export const statusText = (
  view: PuttView,
  playing: boolean,
  isBot: boolean,
  words: PuttWords,
  names: Names = { own: text.you, rival: text.rival },
): string => {
  if (view.winner !== null) {
    if (view.winner === "draw") return seatText.aDraw;
    const who = view.winner === view.you ? names.own : names.rival;
    return who === seatText.you ? seatText.youWin : fill(seatText.wins, { name: who });
  }
  if (!playing) return text.getReady;
  if (view.stage === "card") return text.holeDone;
  if (view.stage === "beat" && view.last) {
    const mine = view.last.seat === view.you;
    return resultText(
      view.last,
      mine ? names.own : names.rival,
      mine && names.own === seatText.you,
    );
  }
  if (view.stage === "flight") {
    if (view.turn !== view.you) return fill(seatText.shotOf, { name: names.rival });
    return names.own === seatText.you ? text.inFlight : fill(seatText.shotOf, { name: names.own });
  }
  if (view.turn === view.you) {
    if (isBot) return text.botAiming;
    return view.shot !== null || view.holding ? words.armed : words.aim;
  }
  return isBot ? text.waitPlayer : fill(seatText.aiming, { name: names.rival });
};
