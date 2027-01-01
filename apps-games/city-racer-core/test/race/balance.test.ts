import { describe, expect, it } from "vitest";
import type { PLAYERS } from "../../src/race/levels";
import type { Difficulty } from "../../src/race/types";
import { race } from "./run";

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Ten whole races of one scripted player on one level, each also checked for trouble. */
async function ten(difficulty: Difficulty, who: keyof typeof PLAYERS) {
  const races = [];
  for (const seed of SEEDS) races.push(await race(difficulty, who, seed));
  const places = races.map((r) => r.place);
  console.info(`${who} on ${difficulty}: places ${places.join("")}`);
  for (const [i, r] of races.entries()) {
    const at = `${who} on ${difficulty}, seed ${i + 1}`;
    expect(
      r.standings.every((s) => s.finished !== undefined),
      at,
    ).toBe(true);
    for (const id of ["vesper", "juno", "marlow"]) {
      expect(r.standings.find((s) => s.id === id)?.estimated, at).toBe(false);
      expect(r.resets[id] ?? 0, `${at}: ${id} resets`).toBeLessThanOrEqual(2);
    }
    expect(r.stuck, `${at}: under 8 km/h`).toBeLessThanOrEqual(6);
    expect(r.outside, `${at}: past a wall`).toBeLessThanOrEqual(0.3);
    expect(r.overlapping, `${at}: lasting overlap`).toBeLessThanOrEqual(1);
    expect(r.spacing, `${at}: traffic spacing`).toBeGreaterThan(30);
  }
  return { races, places };
}

const count = (places: number[], at: (place: number) => boolean) => places.filter(at).length;

describe("balance over ten seeded races", () => {
  it("lets a steady player win on Easy", async () => {
    const { places } = await ten("easy", "steady");
    expect(count(places, (p) => p === 1)).toBeGreaterThanOrEqual(9);
    expect(Math.max(...places)).toBeLessThanOrEqual(2);
  });

  it("keeps a steady player close on Medium", async () => {
    const { races, places } = await ten("medium", "steady");
    expect(races.filter((r) => r.behindWinner <= 6).length).toBeGreaterThanOrEqual(8);
    expect(count(places, (p) => p === 1)).toBeGreaterThanOrEqual(1);
    expect(count(places, (p) => p === 1)).toBeLessThanOrEqual(6);
  });

  it("never lets a steady player win on Hard", async () => {
    const { places } = await ten("hard", "steady");
    expect(count(places, (p) => p === 1)).toBe(0);
  });

  it("gives a quick player the podium on Hard, rarely the win", async () => {
    const { places } = await ten("hard", "quick");
    expect(count(places, (p) => p <= 3)).toBeGreaterThanOrEqual(5);
    expect(count(places, (p) => p === 1)).toBeLessThanOrEqual(3);
  });

  it("lets an expert win on Hard", async () => {
    const { places } = await ten("hard", "expert");
    expect(count(places, (p) => p === 1)).toBeGreaterThanOrEqual(5);
    expect(Math.max(...places)).toBeLessThanOrEqual(3);
  });
});
