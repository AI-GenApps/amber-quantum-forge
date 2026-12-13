import type { State, TrailEvent } from "@web-games/merge-trails-core";
import { DIRECTION_NAMES } from "../board/input";

/** One sentence for a screen reader after a swipe: what moved, what merged, what broke. */
export const describeMove = (
  direction: number,
  events: readonly TrailEvent[],
  state: State,
): string => {
  const parts = [`Moved ${DIRECTION_NAMES[direction] ?? "somewhere"}.`];
  const merges = events.filter((event) => event.type === "merge");
  const top = Math.max(0, ...merges.map((event) => (event.type === "merge" ? event.tier : 0)));
  if (merges.length === 1) parts.push(`Merged into tier ${top}.`);
  else if (merges.length > 1) parts.push(`${merges.length} merges, best tier ${top}.`);
  const ice = events.filter((event) => event.type === "iceBreak").length;
  if (ice > 0) parts.push(ice === 1 ? "One ice cell melted." : `${ice} ice cells melted.`);
  if (events.some((event) => event.type === "lockOpen")) parts.push("A lock opened.");
  parts.push(`Score ${state.score}.`);
  return parts.join(" ");
};
