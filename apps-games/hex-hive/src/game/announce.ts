import { type Direction, type HexEvent, tierName } from "@web-games/hex-hive-core";
import { directionLabel } from "./labels";

/** The sentence a screen reader hears after a move: what slid, what merged, what appeared. */
export const describeMove = (
  direction: Direction,
  events: readonly HexEvent[],
  score: number,
): string => {
  const parts = [`Slid ${directionLabel(direction)}.`];
  const merges = events.flatMap((event) => (event.type === "merge" ? [event] : []));
  if (merges.length > 0) {
    parts.push(
      `Merged ${merges.length === 1 ? "one pair" : `${merges.length} pairs`} into ${merges
        .map((merge) => tierName(merge.tier))
        .join(", ")}.`,
    );
  }
  for (const event of events) {
    if (event.type === "spawn") parts.push(`New ${tierName(event.tier)} tile.`);
    if (event.type === "milestone") parts.push(`New highest tile: ${tierName(event.tier)}.`);
    if (event.type === "win") parts.push("You made the Queen. The hive is won.");
    if (event.type === "gameOver") parts.push("No moves left. Game over.");
  }
  parts.push(`Score ${score}.`);
  return parts.join(" ");
};
