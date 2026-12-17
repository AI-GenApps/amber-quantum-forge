import { type BowlView, FRAMES } from "@web-games/two-player-core/games/79-ten-pin-bowling";

/** Which frame and roll the lane is on, or the roll-off. */
export const frameLabel = (view: BowlView): string =>
  view.attempt > 0
    ? `Roll-off ${view.attempt} of 3`
    : `Frame ${Math.min(FRAMES, Math.max(1, view.frame))} of ${FRAMES}  Roll ${view.rollNo}`;

/** What the roll that just ended did. */
export const resultText = (last: NonNullable<BowlView["last"]>): string => {
  if (last.strike) return "Strike!";
  if (last.spare) return "Spare!";
  if (last.gutter) return "Gutter ball";
  if (last.pins === 0) return "No pins";
  return last.pins === 1 ? "1 pin" : `${last.pins} pins`;
};

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BowlView,
  playing: boolean,
  isBot: boolean,
  hint: boolean,
): string => {
  if (view.winner !== null) {
    if (view.winner === "draw") return "A draw";
    return view.winner === view.you ? "You win" : "Rival wins";
  }
  if (!playing) return "Get ready";
  if (view.stage === "roll") return view.turnSeat === view.you ? "Rolling" : "Rival is rolling";
  if (view.stage === "beat" && view.last) {
    return view.last.seat === view.you ? resultText(view.last) : `Rival: ${resultText(view.last)}`;
  }
  if (view.yourTurn) {
    if (isBot) return "Bot is aiming";
    return hint ? "Swipe up, a bit faster" : "Press, then swipe up";
  }
  return isBot ? "Wait for the player" : "Rival is aiming";
};
