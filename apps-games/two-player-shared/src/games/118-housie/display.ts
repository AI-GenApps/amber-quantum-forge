import type { ContestView } from "@repo/duo-protocol/table";
import { text } from "./messages";
export type HousieView = Extract<ContestView, { game: "housie" }>;
export const labels = () => text.prizes;
export const previous = (calls: number[]) =>
  Array.from({ length: 5 }, (_, i) => calls.at(-2 - i) ?? "–");
