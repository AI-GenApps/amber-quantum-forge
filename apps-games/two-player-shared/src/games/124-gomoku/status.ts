import type { MatchMode, MatchPhase, Seat } from "@web-games/two-player-core";
import type { GomokuView } from "@web-games/two-player-core/games/124-gomoku";
import { seatText } from "../../shell/messages/seats";
import { turnText, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text } from "./messages";

/** What one player's controls say. */
export function status(
  view: GomokuView,
  seat: Seat,
  mode: MatchMode,
  phase: MatchPhase,
  selected: number | null,
): string {
  if (phase === "countdown") return playText.getReady;
  if (view.winner === "draw") return seatText.aDraw;
  if (view.winner !== null) return winText(mode, view.winner);
  if (view.turn !== seat) {
    if (mode === "bot") return seat === "p2" ? playText.waiting : playText.botThinking;
    return turnText(mode, seat, view.turn ?? seat);
  }
  if (mode === "bot" && seat === "p2") return playText.thinking;
  if (selected === null) return text.pick;
  return view.cells[selected] ? text.taken : seatText.yourTurn;
}
