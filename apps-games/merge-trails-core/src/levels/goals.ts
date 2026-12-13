import type { Goal } from "../types";

/** Short constructors so a level reads like one line of data. */
export const goal = {
  tier: (tier: number): Goal => ({ kind: "tier", tier }),
  score: (score: number): Goal => ({ kind: "score", score }),
  ice: { kind: "ice" } as Goal,
};
