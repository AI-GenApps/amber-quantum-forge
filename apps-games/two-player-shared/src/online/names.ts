import type { Snapshot } from "@repo/duo-protocol";
import type { PerSeat, Seat } from "@web-games/two-player-core";
import { createContext } from "preact";
import { finalTally } from "./stage";
export const FriendName = createContext<string | undefined>(undefined);
export function onlineNames(seat: Seat, friend?: string): PerSeat<string> {
  return seat === "p1" ? { p1: "You", p2: friend || "Star" } : { p1: friend || "Sun", p2: "You" };
}
export function outcome(winner?: { mine: boolean; name: string | undefined }) {
  return !winner ? "Draw" : winner.mine ? "You win!" : winner.name + " wins!";
}
export function matchResult(
  state:
    | (Pick<Snapshot, "winner" | "scores"> & { round?: number; view?: unknown })
    | null
    | undefined,
  seat: Seat,
  friend?: string,
) {
  if (!state) return "Match complete";
  const rival = seat === "p1" ? "p2" : "p1";
  const text = outcome(
    state.winner === "draw" || !state.winner
      ? undefined
      : { mine: state.winner === seat, name: onlineNames(seat, friend)[rival] },
  );
  if (state.round === 1) {
    const tally = finalTally(state.view);
    return tally ? `${text} ${tally.pair[seat]}–${tally.pair[rival]}${tally.unit}` : text;
  }
  return `${text} ${state.scores[seat]}–${state.scores[rival]}${state.round ? " in rounds" : ""}`;
}
