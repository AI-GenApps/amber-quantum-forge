import { describe, expect, it } from "vitest";
import { makeRng } from "./helpers.testkit";
import { generateTree, MAX_GAP } from "./tree";
import { TREE_SEGMENTS } from "./types";

describe("57 timber tap: tree generation", () => {
  it("follows the branch rules for many seeds", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const tree = generateTree(makeRng(seed));
      expect(tree).toHaveLength(TREE_SEGMENTS);
      expect(tree[0]).toBe("none");
      let gap = 0;
      for (let i = 0; i < tree.length; i += 1) {
        const segment = tree[i];
        if (segment === "none") {
          gap += 1;
          expect(gap).toBeLessThanOrEqual(MAX_GAP);
        } else {
          gap = 0;
          expect(tree[i - 1]).not.toBe(segment);
        }
      }
    }
  });

  it("is deterministic and varies with the seed", () => {
    expect(generateTree(makeRng(9))).toEqual(generateTree(makeRng(9)));
    expect(generateTree(makeRng(9))).not.toEqual(generateTree(makeRng(10)));
  });

  it("uses all three kinds of segment", () => {
    const seen = new Set(generateTree(makeRng(5), 200));
    expect(seen).toEqual(new Set(["none", "left", "right"]));
  });
});
