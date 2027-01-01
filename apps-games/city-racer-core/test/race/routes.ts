import { expect, it } from "vitest";
import type { CityMap } from "../../src/map/format";
import type { PLAYERS } from "../../src/race/levels";
import type { Difficulty } from "../../src/race/types";
import { race } from "./run";

/** Races on a route other than Harbor Loop: fair on every level, and nobody in trouble. */
export function checkRoute(map: CityMap): void {
  const run = async (difficulty: Difficulty, who: keyof typeof PLAYERS, seed: number) => {
    const r = await race(difficulty, who, seed, map);
    const at = `${who} on ${difficulty}, seed ${seed}`;
    for (const id of ["vesper", "juno", "marlow"]) {
      expect(r.standings.find((s) => s.id === id)?.estimated, at).toBe(false);
      expect(r.resets[id] ?? 0, `${at}: ${id} resets`).toBeLessThanOrEqual(2);
    }
    expect(r.stuck, `${at}: under 8 km/h`).toBeLessThanOrEqual(6);
    expect(r.outside, `${at}: past a wall`).toBeLessThanOrEqual(0.3);
    expect(r.overlapping, `${at}: lasting overlap`).toBeLessThanOrEqual(1);
    return r.place;
  };

  it.each([1, 2])("lets a steady player win on Easy (seed %i)", async (seed) => {
    expect(await run("easy", "steady", seed)).toBe(1);
  });

  it.each([1, 2])("keeps a steady player near the front on Medium (seed %i)", async (seed) => {
    expect(await run("medium", "steady", seed)).toBeLessThanOrEqual(2);
  });

  it("wants more than a steady player on Hard, and lets an expert win", async () => {
    expect(await run("hard", "steady", 1)).toBeGreaterThan(1);
    expect(await run("hard", "expert", 1)).toBe(1);
  });
}
