import { type FlickView, MIN_PULL } from "@web-games/two-player-core/games/27-flick-soccer";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: FlickView,
  playing: boolean,
  isBot: boolean,
  hint: string | null,
): string => {
  if (view.over) {
    if (view.winner === "draw") return "A draw";
    return view.winner === view.you ? "You win" : "Rival wins";
  }
  if (!playing) return "Get ready";
  if (view.scored !== null) return view.scored === view.you ? "Goal for you" : "Goal against you";
  if (view.phase === "slide") return "Everything is sliding";
  if (view.phase === "beat") return view.myTurn ? "Settled" : "Settled, next flick";
  if (!view.myTurn) return isBot ? "Wait for the player" : "Rival is aiming";
  if (isBot) return "Bot is aiming";
  if (view.pull) {
    return Math.hypot(view.pull.dx, view.pull.dy) >= MIN_PULL
      ? "Let go to flick"
      : "Pull back further";
  }
  return hint ?? "Pull a disc back and let go";
};
