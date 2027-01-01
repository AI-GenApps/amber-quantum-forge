import type { RivalId } from "@city-racer/core";

export const RACERS: Record<RivalId | "player", { name: string; color: string }> = {
  player: { name: "You", color: "#d9221a" },
  vesper: { name: "Vesper", color: "#0fa3a0" },
  juno: { name: "Juno", color: "#6b3fe0" },
  marlow: { name: "Marlow", color: "#a8d42a" },
};

/** 1 -> "1st" */
export function ordinal(place: number): string {
  return `${place}${["st", "nd", "rd"][place - 1] ?? "th"}`;
}
