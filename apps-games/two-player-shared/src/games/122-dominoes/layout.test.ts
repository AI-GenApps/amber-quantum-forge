import { createRng } from "@web-games/kit";
import {
  ends,
  extend,
  type Link,
  openEnds,
  TILES,
} from "@web-games/two-player-core/games/122-dominoes";
import { describe, expect, it } from "vitest";
import { chainLayout, fit, type Half, type Placed } from "./layout";

/** A random legal chain, growing on either end, and where its opening tile ended up. */
function random(seed: number) {
  const rng = createRng(seed);
  const pool = rng.shuffle(TILES.map((_, id) => id));
  let chain: Link[] = [],
    opening = 0;
  for (let grown = true; grown; ) {
    grown = false;
    const open = openEnds(chain);
    for (const tile of rng.shuffle(pool)) {
      const fits = (["left", "right"] as const).filter(
        (end) => !open || ends(tile).includes(open[end === "left" ? 0 : 1]),
      );
      if (!fits.length) continue;
      const end = rng.pick(fits);
      if (chain.length && end === "left") opening++;
      chain = extend(chain, tile, end);
      pool.splice(pool.indexOf(tile), 1);
      grown = true;
      break;
    }
  }
  return { chain, opening };
}

const overlap = (a: Half, b: Half) =>
  Math.min(a.x, b.x) + 1 - Math.max(a.x, b.x) > 0 &&
  Math.min(a.y, b.y) + 1 - Math.max(a.y, b.y) > 0;

/** Two unit squares that share part of a side. */
const touching = (a: Half, b: Half) => {
  const across = Math.min(a.x, b.x) + 1 - Math.max(a.x, b.x),
    down = Math.min(a.y, b.y) + 1 - Math.max(a.y, b.y);
  return (across === 0 && down > 0) || (down === 0 && across > 0);
};

function check(placed: Placed[]) {
  const halves = placed.flatMap((p, tile) => p.halves.map((half) => ({ half, tile })));
  for (const a of halves)
    for (const b of halves) if (a.tile < b.tile) expect(overlap(a.half, b.half)).toBe(false);
  for (let i = 1; i < placed.length; i++) {
    const before = (placed[i - 1] as Placed).halves[1],
      after = (placed[i] as Placed).halves[0];
    expect(after.value).toBe(before.value);
    expect(touching(before, after)).toBe(true);
  }
}

describe("domino chain layout", () => {
  it("never overlaps or leaves a gap, faces matching numbers and fits 14 units", () => {
    let longest = 0;
    for (let seed = 1; seed <= 1500; seed++) {
      const { chain, opening } = random(seed);
      longest = Math.max(longest, chain.length);
      const placed = chainLayout(chain, opening);
      expect(placed.map((p) => p.tile)).toEqual(chain.map((l) => l.tile));
      check(placed);
      const size = fit(placed, 336, 240);
      expect(size.width).toBeLessThanOrEqual(14);
      expect(size.height).toBeLessThanOrEqual(10);
      expect(size.width * size.unit).toBeLessThanOrEqual(336);
      expect(size.height * size.unit).toBeLessThanOrEqual(240 + 1e-6);
    }
    expect(longest).toBeGreaterThan(20);
  });

  it("stands a double across the row and turns the corner at the edge", () => {
    let chain: Link[] = [];
    // 6-6, then a long run to the right.
    for (const [a, b] of [
      [6, 6],
      [6, 0],
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
      [2, 2],
    ] as const)
      chain = extend(
        chain,
        TILES.findIndex(([x, y]) => x === Math.min(a, b) && y === Math.max(a, b)),
        "right",
      );
    const placed = chainLayout(chain, 0);
    const [opening] = placed as [Placed];
    expect(opening.halves.map((h) => h.x)).toEqual([-0.5, -0.5]);
    // 1-1 no longer fits along the row, so it turns down it, half a unit above the middle.
    expect(placed[4]?.halves.map((h) => [h.x, h.y])).toEqual([
      [5.5, -0.5],
      [5.5, 0.5],
    ]);
    // The tile after a corner lies flat and runs back.
    expect(placed[5]?.halves.map((h) => [h.x, h.y])).toEqual([
      [5.5, 1.5],
      [4.5, 1.5],
    ]);
    check(placed);
  });
});
