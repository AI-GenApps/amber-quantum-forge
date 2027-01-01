import type { GameEntry } from "../types";

/** Batch 13: games known all over the world, each played on one full screen. */
export const BATCH_13: readonly GameEntry[] = [
  {
    id: 122,
    slug: "dominoes",
    name: "Dominoes",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: true,
    batch: 13,
    load: () => import("../../games/122-dominoes"),
  },
];
