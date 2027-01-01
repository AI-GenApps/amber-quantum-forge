import type { MatchMode } from "@web-games/two-player-core";
import { type BowlView, FRAMES } from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { seatText } from "../../shell/messages/seats";
import { opponentName, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text } from "./messages";

/** Which frame and roll the lane is on, or the roll-off. */
export const frameLabel = (view: BowlView, compact = false): string =>
  view.attempt > 0
    ? fill(text.rollOff, { n: view.attempt })
    : fill(compact ? text.frameShort : text.frame, {
        frame: Math.min(FRAMES, Math.max(1, view.frame)),
        frames: FRAMES,
        roll: view.rollNo,
      });

/** What the roll that just ended did. */
export const resultText = (last: NonNullable<BowlView["last"]>): string => {
  if (last.strike) return text.strike;
  if (last.spare) return text.spare;
  if (last.gutter) return text.gutter;
  if (last.pins === 0) return text.noPins;
  return plural(text.pins, last.pins);
};

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BowlView,
  playing: boolean,
  isBot: boolean,
  hint: boolean,
  mode: MatchMode = "friend",
): string => {
  // The bot half calls the person "Player" so the sentences still read.
  const them = isBot ? playText.player : opponentName(mode, view.you);
  if (view.winner !== null) {
    if (view.winner === "draw") return seatText.aDraw;
    return view.winner === view.you
      ? winText(mode, view.you)
      : fill(seatText.wins, { name: opponentName(mode, view.you) });
  }
  if (!playing) return playText.getReady;
  if (view.stage === "roll")
    return view.turnSeat === view.you ? text.rolling : fill(seatText.bowling, { name: them });
  if (view.stage === "beat" && view.last) {
    return view.last.seat === view.you
      ? resultText(view.last)
      : fill(text.theirResult, { name: them, result: resultText(view.last) });
  }
  if (view.yourTurn) {
    if (isBot) return playText.botAiming;
    return hint ? text.swipeFaster : text.press;
  }
  return isBot ? playText.waitForPlayer : fill(seatText.aiming, { name: them });
};
