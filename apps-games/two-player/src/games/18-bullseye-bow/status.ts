import type { MatchMode, Seat } from "@web-games/two-player-core";
import type { BullseyeView } from "@web-games/two-player-core/games/18-bullseye-bow";
import { opponentName, sideName, sideSays } from "../../shell/seats";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: BullseyeView,
  playing: boolean,
  isBot: boolean,
  mode: MatchMode,
  seat: Seat,
): string => {
  const other = opponentName(mode, seat);
  if (view.winner !== null) {
    if (view.winner === "draw") return "A draw";
    return view.winner === view.you ? sideSays(mode, seat, "win", "wins") : `${other} wins`;
  }
  if (!playing) return "Get ready";
  const last = view.arrows[view.arrows.length - 1];
  if (view.phase === "beat" && last) {
    if (last.seat === view.you)
      return last.points > 0 ? `${sideName(mode, seat)} scored ${last.points}` : "Missed the board";
    return last.points > 0 ? `${other} scored ${last.points}` : `${other} missed`;
  }
  if (view.yourTurn) {
    if (isBot) return "Bot is aiming";
    return view.press ? "Lift to shoot" : "Press and drag to aim";
  }
  return view.shooter === view.you
    ? "Get ready"
    : isBot
      ? "Wait for the player"
      : `${other} is aiming`;
};
