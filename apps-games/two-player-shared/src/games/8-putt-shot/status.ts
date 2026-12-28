import type { PuttView, ShotRecord } from "@web-games/two-player-core/games/8-putt-shot";
import type { PuttWords } from "./skin";

/** What the seat calls itself and the other seat: "You" and "Rival", or "Bot" and "Player". */
export interface Names {
  readonly own: string;
  readonly rival: string;
}

const resultText = (last: ShotRecord, who: string, you: boolean): string => {
  switch (last.end) {
    case "holed":
      return you ? "You holed it!" : `${who} holed it`;
    case "out":
      return `${who} went out of bounds`;
    case "timeout":
      return you ? "Out of time" : `${who} ran out of time`;
    default:
      return last.lip ? `${who} lipped out` : you ? "Ball at rest" : `${who}'s ball at rest`;
  }
};

/** One line that tells the seat what is going on. */
export const statusText = (
  view: PuttView,
  playing: boolean,
  isBot: boolean,
  words: PuttWords,
  names: Names = { own: "You", rival: "Rival" },
): string => {
  if (view.winner !== null) {
    if (view.winner === "draw") return "A draw";
    const who = view.winner === view.you ? names.own : names.rival;
    return who === "You" ? "You win" : `${who} wins`;
  }
  if (!playing) return "Get ready";
  if (view.stage === "card") return "Hole done";
  if (view.stage === "beat" && view.last) {
    const mine = view.last.seat === view.you;
    return resultText(view.last, mine ? names.own : names.rival, mine && names.own === "You");
  }
  if (view.stage === "flight") {
    return view.turn === view.you
      ? names.own === "You"
        ? "Ball in flight"
        : `${names.own}'s shot`
      : `${names.rival}'s shot`;
  }
  if (view.turn === view.you) {
    if (isBot) return "Bot is aiming";
    return view.shot !== null || view.holding ? words.armed : words.aim;
  }
  return isBot ? "Wait for the player" : `${names.rival} is aiming`;
};
