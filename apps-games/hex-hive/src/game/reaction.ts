import type { HexEvent } from "@web-games/hex-hive-core";

export type Pose = "idle" | "pleased" | "concerned" | "relieved" | "crowned" | "encouraging";

export function reaction(previous: boolean, directions: number, merged: boolean): Pose {
  if (directions === 0) return "encouraging";
  if (directions <= 2 || (previous && directions === 3)) return "concerned";
  if (previous) return "relieved";
  return merged ? "pleased" : "idle";
}

export const hasMerge = (events: readonly HexEvent[]) =>
  events.some((event) => event.type === "merge");
