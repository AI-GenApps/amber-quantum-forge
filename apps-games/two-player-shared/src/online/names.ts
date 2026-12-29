import type { Snapshot } from "@repo/duo-protocol";
import type { PerSeat, Seat } from "@web-games/two-player-core";
import { createContext } from "preact";
export const FriendName = createContext<string | undefined>(undefined);
export function onlineNames(seat: Seat, friend?: string): PerSeat<string> {
  return seat === "p1" ? { p1: "You", p2: friend || "Star" } : { p1: friend || "Sun", p2: "You" };
}
export function outcome(winner?: { mine: boolean; name: string | undefined }) {
  return !winner ? "Draw" : winner.mine ? "You win!" : winner.name + " wins!";
}
export function matchResult(
  state: Pick<Snapshot, "winner" | "scores"> | null | undefined,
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
  return `${text} ${state.scores[seat]}–${state.scores[rival]}`;
}
