import type { MatchMode, Seat } from "@web-games/two-player-core";
import type { BullseyeView } from "@web-games/two-player-core/games/18-bullseye-bow";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { otherSeat, sideName, subjectName, winText } from "../../shell/seats";
import { text } from "./messages";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BullseyeView,
  playing: boolean,
  isBot: boolean,
  mode: MatchMode,
  seat: Seat,
): string => {
  const other = subjectName(mode, otherSeat(seat));
  if (view.winner !== null) {
    if (view.winner === "draw") return seatText.aDraw;
    return view.winner === view.you ? winText(mode, seat) : fill(seatText.wins, { name: other });
  }
  if (!playing) return text.getReady;
  const last = view.arrows[view.arrows.length - 1];
  if (view.phase === "beat" && last) {
    if (last.seat === view.you) {
      const name = sideName(mode, seat);
      if (last.points === 0) return text.missedBoard;
      return name === seatText.you
        ? fill(text.youScored, { points: last.points })
        : fill(text.scored, { name, points: last.points });
    }
    return last.points > 0
      ? fill(text.scored, { name: other, points: last.points })
      : fill(text.missed, { name: other });
  }
  if (view.yourTurn) {
    if (isBot) return text.botAiming;
    return view.press ? text.liftToShoot : text.pressToAim;
  }
  return view.shooter === view.you
    ? text.getReady
    : isBot
      ? text.waitPlayer
      : fill(seatText.aiming, { name: other });
};
