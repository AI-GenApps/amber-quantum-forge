import type { MatchMode } from "@web-games/two-player-core";
import type { PoolView } from "@web-games/two-player-core/games/36-pool-8";

const FOULS: Readonly<Record<string, string>> = {
  scratch: "Cue ball potted",
  "wrong-ball": "Wrong ball first",
  "no-cushion": "No cushion touched",
  timeout: "Out of time",
};

/** The line under the table: what this seat should do, or what just happened. */
export const statusOf = (view: PoolView, mode: MatchMode, isBot: boolean): string => {
  const rival = mode === "bot" ? (isBot ? "You" : "Bot") : "Rival";
  if (view.stage === "over") {
    if (view.draw) return "Level on balls: a draw";
    const mine = view.winner === view.you;
    if (view.ending === "black-won")
      return mine ? "Black ball potted: you win" : `${rival} potted the black`;
    if (view.ending === "cap")
      return mine ? "Fewer balls left: you win" : `${rival} has fewer balls left`;
    return mine ? `${rival} lost the black ball` : "The black ball went down too soon";
  }
  if (view.stage === "beat" && view.last) {
    const mine = view.last.seat === view.you;
    const who = mine ? "You" : rival;
    if (view.last.foul) return `Foul: ${FOULS[view.last.foul] ?? view.last.foul}`;
    return view.last.kept ? `${who} potted: shoots again` : `${who} missed`;
  }
  if (view.stage === "roll") return "Balls rolling";
  if (!view.yourTurn)
    return view.stage === "place" ? `${rival} places the cue ball` : `${rival} is aiming`;
  if (view.stage === "place") return "Drag the cue ball, lift to place it";
  if (view.aim?.armed) return "Lift to shoot";
  return view.aim ? "Pull back further" : "Pull back from the cue ball";
};
