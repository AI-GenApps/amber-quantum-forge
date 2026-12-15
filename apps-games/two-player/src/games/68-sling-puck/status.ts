import type { SlingView } from "@web-games/two-player-core/games/68-sling-puck";

/** One line that tells the seat what is going on. */
export const statusText = (
  view: SlingView,
  playing: boolean,
  isBot: boolean,
  hint: string | null,
): string => {
  if (view.winner !== null || view.draw) {
    if (view.draw) return "A draw";
    return view.winner === view.you ? "You win" : "Rival wins";
  }
  if (!playing) return "Get ready";
  if (view.stage === "slide") return "Pucks are sliding";
  if (view.stage === "beat") {
    if (view.last?.skipped) return view.yourTurn ? "Out of time" : "Rival ran out of time";
    return view.yourTurn ? "Settled" : "Settled, your turn next";
  }
  if (!view.yourTurn) return isBot ? "Wait for the player" : "Rival is aiming";
  if (isBot) return "Bot is aiming";
  if (view.held) return view.held.armed ? "Let go to flick" : "Pull back further";
  return hint ?? "Pull a puck back and let go";
};
