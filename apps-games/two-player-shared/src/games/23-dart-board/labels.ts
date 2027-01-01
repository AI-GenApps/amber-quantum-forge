import type { MatchMode, Seat } from "@web-games/two-player-core";
import type { DartView, Throw } from "@web-games/two-player-core/games/23-dart-board";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { otherSeat, sideText, subjectName, winText } from "../../shell/seats";
import { text } from "./messages";

/** What a dart is called on the board: "T20", "D16", "18", "Bull", "25" or "Miss". */
export const throwLabel = (dart: Throw): string => {
  switch (dart.ring) {
    case "bull":
      return text.bull;
    case "outer-bull":
      return "25";
    case "treble":
      return `T${dart.sector}`;
    case "double":
      return `D${dart.sector}`;
    case "single":
      return String(dart.sector);
    default:
      return text.miss;
  }
};

/** The text that floats over a dart that just landed. */
export const popupText = (dart: Throw): string => {
  if (dart.bust) return text.bust;
  if (dart.finish) return text.finish;
  if (dart.sudden) return text.closest;
  if (dart.value === 0) return text.miss;
  return dart.ring === "single" ? `+${dart.value}` : `${throwLabel(dart)}  +${dart.value}`;
};

/** The sound and spark a landed dart earns. */
export const feelOf = (dart: Throw): "win" | "hit" | "score" | "miss" => {
  if (dart.finish) return "win";
  if (dart.bust || dart.value === 0) return "miss";
  return dart.ring === "treble" || dart.ring === "double" || dart.ring === "bull" ? "hit" : "score";
};

/** One line that tells the seat what is going on. */
export const statusText = (
  view: DartView,
  playing: boolean,
  isBot: boolean,
  mode: MatchMode,
  seat: Seat,
): string => {
  const me = subjectName(mode, seat);
  const other = subjectName(mode, otherSeat(seat));
  if (view.winner !== null) {
    if (view.winner === "draw") return seatText.aDraw;
    return view.winner === view.you ? winText(mode, seat) : fill(seatText.wins, { name: other });
  }
  if (!playing) return text.getReady;
  const last = view.lastThrow;
  if (view.phase === "beat" && last) {
    const mine = last.seat === view.you;
    if (last.bust) return mine ? text.bustLost : fill(text.busts, { name: other });
    if (last.finish)
      return mine
        ? sideText(mode, seat, text.youFinish, text.nameFinish)
        : fill(text.finishes, { name: other });
    if (last.value === 0) return mine ? text.missedBoard : fill(text.missed, { name: other });
    return fill(text.scored, { name: mine ? me : other, points: last.value });
  }
  if (view.yourTurn) {
    if (isBot) return text.botAiming;
    return view.press ? text.liftToThrow : text.pressToAim;
  }
  return isBot ? text.waitPlayer : fill(seatText.aiming, { name: other });
};
