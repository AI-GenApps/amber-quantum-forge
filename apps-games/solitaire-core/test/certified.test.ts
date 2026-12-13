import { describe, expect, it } from "vitest";
import { CERTIFIED, certifiedDeal, certifiedEntries, certifiedSolution } from "../src/certified";
import { CERTIFIED_SEEDS } from "../src/content/seeds";
import { replay } from "../src/replay";
import { type GameOptions, parseOptionsKey } from "../src/types";
import { certifiedCount, hasWinnableDeals } from "../src/winnable";

const MINIMUM: Readonly<Record<string, number>> = {
  "klondike-d1": 400,
  freecell: 400,
  "spider-s1": 400,
  "spider-s2": 200,
};

const optionsOf = (key: string): GameOptions => parseOptionsKey(key) as GameOptions;

describe("certified deals", () => {
  it.each(Object.entries(MINIMUM))("%s has at least %d certified deals", (key, minimum) => {
    expect(CERTIFIED[key]?.length ?? 0).toBeGreaterThanOrEqual(minimum);
    expect(certifiedCount(optionsOf(key))).toBe(CERTIFIED[key]?.length);
    expect(hasWinnableDeals(optionsOf(key))).toBe(true);
  });

  it("keeps the seed index in step with the certificates", () => {
    for (const [key, entries] of Object.entries(CERTIFIED)) {
      expect(CERTIFIED_SEEDS[key]).toEqual(entries.map((entry) => entry[0]));
    }
  });

  it.each(
    Object.keys(CERTIFIED),
  )("%s: seeds ascend and every certificate replays to a win", (key) => {
    const options = optionsOf(key);
    let previous = -1;
    for (const [seed, moves] of certifiedEntries(options)) {
      expect(seed).toBeGreaterThan(previous);
      previous = seed;
      const result = replay({ options, seed }, moves);
      expect(result.ok && result.won).toBe(true);
    }
  }, 120000);

  it("decodes a certificate into moves and finds it by deal", () => {
    const options = optionsOf("freecell");
    const first = certifiedDeal(options, 0);
    expect(first).not.toBeNull();
    expect(first && certifiedSolution(first.deal)).toEqual(first?.moves);
    expect(certifiedDeal(options, 100000)).toBeNull();
    expect(certifiedSolution({ options, seed: 0xffffffff })).toBeNull();
  });
});
