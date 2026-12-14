import type { GameEntry } from "./types";

/**
 * The games in the pack. Each batch appends its entries here in its register step; the base ships
 * none, so the app boots to an empty home.
 */
export const ENTRIES: readonly GameEntry[] = [];
