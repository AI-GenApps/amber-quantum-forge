import type { MatchMode, Seat } from "@web-games/two-player-core";
import { type FlickView, MIN_PULL } from "@web-games/two-player-core/games/27-flick-soccer";
import { sideName, sideSays } from "../../shell/seats";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: FlickView,
  playing: boolean,
  isBot: boolean,
  hint: string | null,
  mode: MatchMode = "friend",
): string => {
  const other: Seat = view.you === "p1" ? "p2" : "p1";
  if (view.over) {
    if (view.winner === "draw") return "A draw";
    return sideSays(mode, view.winner as Seat, "win", "wins");
  }
  if (!playing) return "Get ready";
  if (view.scored !== null) return `Goal for ${sideName(mode, view.scored)}`;
  if (view.phase === "slide") return "Everything is sliding";
  if (view.phase === "beat") return view.myTurn ? "Settled" : "Settled, next flick";
  if (!view.myTurn) return isBot ? "Wait for the player" : `${sideName(mode, other)} is aiming`;
  if (isBot) return "Bot is aiming";
  if (view.pull) {
    return Math.hypot(view.pull.dx, view.pull.dy) >= MIN_PULL
      ? "Let go to flick"
      : "Pull back further";
  }
  return hint ?? "Pull a disc back and let go";
};
