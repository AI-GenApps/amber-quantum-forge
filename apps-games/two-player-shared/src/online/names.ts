import type { Snapshot } from "@repo/duo-protocol";
import type { PerSeat, Seat } from "@web-games/two-player-core";
import { createContext } from "preact";
import { fill } from "../i18n";
import { seatText } from "../shell/messages/seats";
import { onlineText } from "./messages/online";
import { seatWords } from "./messages/seats";
import { finalTally } from "./stage";
export const FriendName = createContext<string | undefined>(undefined);
export function onlineNames(seat: Seat, friend?: string): PerSeat<string> {
  const [first, second] = seatWords.names;
  return seat === "p1"
    ? { p1: seatText.you, p2: friend || second }
    : { p1: friend || first, p2: seatText.you };
}
export function outcome(winner?: { mine: boolean; name: string | undefined }) {
  return !winner
    ? seatText.draw
    : winner.mine
      ? onlineText.youWin
      : fill(onlineText.nameWins, { name: winner.name! });
}
export function matchResult(
  state:
    | (Pick<Snapshot, "winner" | "scores"> & { round?: number; view?: unknown })
    | null
    | undefined,
  seat: Seat,
  friend?: string,
) {
  if (!state) return onlineText.matchComplete;
  const rival = seat === "p1" ? "p2" : "p1";
  const text = outcome(
    state.winner === "draw" || !state.winner
      ? undefined
      : { mine: state.winner === seat, name: onlineNames(seat, friend)[rival] },
  );
  if (state.round === 1) {
    const tally = finalTally(state.view);
    if (!tally) return text;
    const message =
      tally.unit === "remaining"
        ? onlineText.scoreRemaining
        : tally.unit === "cups"
          ? onlineText.scoreCups
          : onlineText.score;
    return fill(message, { result: text, mine: tally.pair[seat], theirs: tally.pair[rival] });
  }
  return fill(state.round ? onlineText.scoreRounds : onlineText.score, {
    result: text,
    mine: state.scores[seat],
    theirs: state.scores[rival],
  });
}
