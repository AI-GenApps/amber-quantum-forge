import type { MatchMode } from "@web-games/two-player-core";
import { type BowlView, FRAMES } from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { opponentName, sideSays } from "../../shell/seats";

/** Which frame and roll the lane is on, or the roll-off. */
export const frameLabel = (view: BowlView, compact = false): string =>
  view.attempt > 0
    ? `Roll-off ${view.attempt} of 3`
    : compact
      ? `F${Math.min(FRAMES, Math.max(1, view.frame))}/${FRAMES} · Roll ${view.rollNo}`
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
  mode: MatchMode = "friend",
): string => {
  // The bot half calls the person "Player" so the sentences still read.
  const them = isBot ? "Player" : opponentName(mode, view.you);
  if (view.winner !== null) {
    if (view.winner === "draw") return "A draw";
    return view.winner === view.you
      ? sideSays(mode, view.you, "win", "wins")
      : `${opponentName(mode, view.you)} wins`;
  }
  if (!playing) return "Get ready";
  if (view.stage === "roll") return view.turnSeat === view.you ? "Rolling" : `${them} is rolling`;
  if (view.stage === "beat" && view.last) {
    return view.last.seat === view.you
      ? resultText(view.last)
      : `${them}: ${resultText(view.last)}`;
  }
  if (view.yourTurn) {
    if (isBot) return "Bot is aiming";
    return hint ? "Swipe up, a bit faster" : "Press, then swipe up";
  }
  return isBot ? "Wait for the player" : `${them} is aiming`;
};
