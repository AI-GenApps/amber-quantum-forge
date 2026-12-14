import type { GameEntry } from "./types";

/**
 * The games in the pack. Each batch appends its entries here in its register step and edits
 * nothing else in the shell; the base ships none, so the app boots to an empty home.
 *
 *   {
 *     id: 33, slug: "tic-tac-toe", name: "Tic Tac Toe", archetype: "GT",
 *     minTouchPoints: 1, hasBot: true, batch: 1,
 *     blurb: "Three in a row wins.",
 *     rules: "Take turns marking a square. Three in a row wins the round.",
 *     load: () => import("../games/33-tic-tac-toe"),
 *   },
 */
export const ENTRIES: readonly GameEntry[] = [];
