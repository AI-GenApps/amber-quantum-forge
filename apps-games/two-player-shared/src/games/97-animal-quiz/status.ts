import type { DeductionView } from "@web-games/two-player-core/games/2-mystery-faces";
import { ROSTER } from "@web-games/two-player-core/games/97-animal-quiz";
import type { SeatProps } from "../../catalog";
import { opponentName, sideSays } from "../../shell/seats";
import { titleCase } from "./AnimalCard";
import type { Face, Ui } from "./AnimalSeat";
export const statusText = (
  props: Pick<SeatProps<DeductionView>, "view" | "seat" | "phase" | "mode">,
  face: Face,
  ui: Ui,
  choice: number | null,
): string => {
  const { view, seat, phase, mode } = props;
  if (face === "over") {
    const winner = view.winner === "p1" || view.winner === "p2" ? view.winner : null;
    return winner === null ? "Round over" : `${sideSays(mode, winner, "win", "wins")} this round`;
  }
  if (phase !== "playing") return "Get ready";
  switch (face) {
    case "cover":
      return "Look away";
    case "bot":
      return view.phase === "pick"
        ? "Choosing an animal"
        : view.phase === "answered"
          ? "Reading the answer"
          : "Thinking of a question";
    case "pick":
      return choice === null
        ? "Pick a secret animal"
        : `Confirm ${titleCase(ROSTER[choice]?.name ?? "")}?`;
    case "ask":
      if (ui === "ask") return "Pick a question";
      if (ui === "guess") return choice === null ? "Tap your guess" : "Is that your guess?";
      return `Ask or guess, ${view.candidates.length} left`;
    case "answered": {
      const last = view.asked[view.asked.length - 1];
      return last ? `${opponentName(mode, seat)} said ${last.answer ? "yes" : "no"}` : "Answer";
    }
    default:
      return view.phase === "pick" ? "Bot is choosing" : "Bot is thinking";
  }
};
