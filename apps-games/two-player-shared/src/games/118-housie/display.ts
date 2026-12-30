import type { ContestView } from "@repo/duo-protocol/table";
export type HousieView = Extract<ContestView, { game: "housie" }>;
export const labels = ["Early Five", "Top line", "Middle line", "Bottom line", "Full House"];
export const previous = (calls: number[]) =>
  Array.from({ length: 5 }, (_, i) => calls.at(-2 - i) ?? "–");
