import { type Contest, ludoMoves } from "@web-games/two-player-core/room";
export const bowl = { type: "roll", x: 0, dx: 0, dy: -180, curve: 0, speed: 1600 };
export const dart = { type: "dart", dx: 0, dy: -50, travel: 50, held: 10, age: 30 };
export function nextAction(v: Contest, index: number) {
  if (v.game === "crazy-eights")
    return { type: v.drawn !== null || !v.deck.draw.length ? "pass" : "draw" };
  if (v.game === "ludo")
    return v.pending ? { type: "piece", piece: ludoMoves(v)[0] } : { type: "roll" };
  if (v.game === "dice-sheet")
    return v.hand.rollsLeft === 3
      ? { type: "roll" }
      : { type: "score", row: v.rows[index]!.entries.indexOf(null) };
  if (v.game === "dart-board") return { ...dart, dy: index ? -90 : -50, travel: 90 };
  if (v.game === "ten-pin-bowling") return { ...bowl, dx: index ? 90 : 0 };
  throw Error("No sequential turn for " + v.game);
}
