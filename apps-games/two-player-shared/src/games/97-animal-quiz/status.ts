import type { DeductionView } from "@web-games/two-player-core/games/2-mystery-faces";
import { ROSTER } from "@web-games/two-player-core/games/97-animal-quiz";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { opponentName, sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { animalName } from "./AnimalArt";
import { titleCase } from "./AnimalCard";
import type { Face, Ui } from "./AnimalSeat";
import { text } from "./messages";
export const statusText = (
  props: Pick<SeatProps<DeductionView>, "view" | "seat" | "phase" | "mode">,
  face: Face,
  ui: Ui,
  choice: number | null,
): string => {
  const { view, seat, phase, mode } = props;
  if (face === "over") {
    const winner = view.winner === "p1" || view.winner === "p2" ? view.winner : null;
    return winner === null
      ? text.roundOver
      : sideText(mode, winner, text.youWinRound, text.winsRound);
  }
  if (phase !== "playing") return playText.getReady;
  switch (face) {
    case "cover":
      return text.lookAway;
    case "bot":
      return view.phase === "pick"
        ? text.choosing
        : view.phase === "answered"
          ? text.reading
          : text.asking;
    case "pick":
      return choice === null
        ? text.pickSecret
        : fill(text.confirmNamed, { animal: titleCase(animalName(ROSTER[choice]?.name ?? "")) });
    case "ask":
      if (ui === "ask") return text.pickQuestion;
      if (ui === "guess") return choice === null ? text.tapGuess : text.isGuess;
      return fill(text.askOrGuess, { count: view.candidates.length });
    case "answered": {
      const last = view.asked[view.asked.length - 1];
      return last
        ? fill(last.answer ? text.saidYes : text.saidNo, { name: opponentName(mode, seat) })
        : text.answer;
    }
    default:
      return view.phase === "pick" ? text.botChoosing : playText.botThinking;
  }
};
