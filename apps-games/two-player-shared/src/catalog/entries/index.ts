import type { GameEntry } from "../types";
import { BATCH_1 } from "./batch-01";
import { BATCH_2 } from "./batch-02";
import { BATCH_3 } from "./batch-03";
import { BATCH_4 } from "./batch-04";
import { BATCH_5 } from "./batch-05";
import { BATCH_6 } from "./batch-06";
import { BATCH_7 } from "./batch-07";
import { BATCH_8 } from "./batch-08";
import { BATCH_9 } from "./batch-09";
import { BATCH_10 } from "./batch-10";

/**
 * The games in the pack, one file per batch. A batch adds its file (`batch-NN.ts`) and one line
 * here and edits nothing else in the shell. The home screen sorts by number; `id`, `slug`, `name`,
 * `archetype`, `minTouchPoints` and `hasBot` must match the `meta` that the game's core exports
 * (a test compares them).
 */
export const ENTRIES: readonly GameEntry[] = [
  ...BATCH_1,
  ...BATCH_2,
  ...BATCH_3,
  ...BATCH_4,
  ...BATCH_5,
  ...BATCH_6,
  ...BATCH_7,
  ...BATCH_8,
  ...BATCH_9,
  ...BATCH_10,
  ...(import.meta.env?.VITE_DUO_MOBILE === "true"
    ? []
    : [
        {
          id: 116,
          slug: "poker",
          name: "Midnight Hold’em",
          archetype: "CD",
          minTouchPoints: 1,
          hasBot: true,
          batch: 11,
          blurb: "Play Texas Hold’em with a friend and up to three computer rivals.",
          rules:
            "Start with 1,000 chips. Hold to peek at your two cards. Make the best five-card hand using the shared board, or get everyone else to fold. Lead after five hands or play until one stack remains.",
          load: () => import("../../games/116-poker"),
        } satisfies GameEntry,
      ]),
];
