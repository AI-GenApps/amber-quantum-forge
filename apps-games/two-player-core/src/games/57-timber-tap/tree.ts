import type { Rng } from "@web-games/kit";
import { type Branch, TREE_SEGMENTS } from "./types";

/** No run of branchless segments is longer than this. */
export const MAX_GAP = 3;

/** The choices for one segment with their weights. */
const CHOICES: readonly (readonly [Branch, number])[] = [
  ["none", 0.3],
  ["left", 0.35],
  ["right", 0.35],
];

/**
 * One tree from the round seed. The bottom segment is bare. A branch never sits right above a
 * branch on the same side, and a run of bare segments never gets longer than `MAX_GAP`.
 */
export const generateTree = (rng: Rng, length: number = TREE_SEGMENTS): readonly Branch[] => {
  const tree: Branch[] = ["none"];
  let gap = 1;
  for (let i = 1; i < length; i += 1) {
    const below = tree[i - 1];
    const allowed = CHOICES.filter(([branch]) => branch !== below || branch === "none").filter(
      ([branch]) => gap < MAX_GAP || branch !== "none",
    );
    const next = rng.weighted(
      allowed.map(([branch]) => branch),
      allowed.map(([, weight]) => weight),
    );
    tree.push(next);
    gap = next === "none" ? gap + 1 : 0;
  }
  return tree;
};
