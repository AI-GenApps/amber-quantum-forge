import { describe, expect, it } from "vitest";
import { DECK40, rank40, suit40 } from "../../kits/deck40";
import { bestGroups, groupsIn, layOff, looseAfterDrop, looseOf, points, total } from "./groups";
import { card, cards, makeRng } from "./helpers.testkit";

/** A second, plain search: pick or skip each group of every subset of the hand. */
function slow(hand: readonly number[]) {
  const group = (some: readonly number[]) => {
    if (some.length < 3) return false;
    const sorted = [...some].sort((a, b) => a - b);
    if (some.length <= 4 && some.every((c) => rank40(c) === rank40(some[0]!))) return true;
    return sorted.every((c, i) => suit40(c) === suit40(sorted[0]!) && c === sorted[0]! + i);
  };
  const best = (left: readonly number[]): number => {
    if (!left.length) return 0;
    const [first, ...rest] = left as [number, ...number[]];
    let least = points(first) + best(rest);
    for (let mask = 0; mask < 1 << rest.length; mask++) {
      const some = [first, ...rest.filter((_, i) => mask & (1 << i))];
      if (group(some)) least = Math.min(least, best(rest.filter((_, i) => !(mask & (1 << i)))));
    }
    return least;
  };
  return best(hand);
}

const names = (groups: number[][]) => groups.map((group) => group.join(" "));

describe("128 rummy groups", () => {
  it("counts aces 1, numbers their own value and J, Q and K 10", () => {
    expect(cards("S1 S2 S7 S10 S11 S12").map(points)).toEqual([1, 2, 7, 10, 10, 10]);
  });

  it("finds sets of three and four and every run, with J after 7", () => {
    expect(names(groupsIn(cards("S5 B5 O5")))).toEqual([cards("S5 B5 O5").join(" ")]);
    expect(groupsIn(cards("S5 B5 O5 C5"))).toHaveLength(5);
    expect(groupsIn(cards("O6 O7 O10"))).toEqual([cards("O6 O7 O10")]);
    expect(groupsIn(cards("O1 O2 O3 O4"))).toHaveLength(3);
    // The ace is low only, and a run goes neither round from K nor into the next suit.
    expect(groupsIn(cards("O11 O12 O1"))).toEqual([]);
    expect(groupsIn(cards("S11 S12 B1"))).toEqual([]);
    expect(groupsIn(cards("O5 C5"))).toEqual([]);
  });

  it("uses a card in one group only", () => {
    // O5 fits the set of fives and the run 5 6 7; the set leaves fewer points loose.
    const found = bestGroups(cards("S5 B5 O5 O6 O7"));
    expect(found.groups.flat()).toHaveLength(3);
    expect(found.points).toBe(Math.min(5 + 5, 6 + 7));
    const both = bestGroups(cards("S5 B5 C5 O5 O6 O7"));
    expect(both.points).toBe(0);
    expect(both.groups).toHaveLength(2);
  });

  it("prefers one run of seven to two shorter ones", () => {
    const found = bestGroups(cards("C1 C2 C3 C4 C5 C6 C7"));
    expect(found.groups).toEqual([cards("C1 C2 C3 C4 C5 C6 C7")]);
    expect(found.loose).toEqual([]);
  });

  it("lays out a hand the same whatever order it is held in", () => {
    const rng = makeRng(3);
    for (let i = 0; i < 300; i++) {
      const hand = rng.shuffle(Array.from({ length: DECK40 }, (_, id) => id)).slice(0, 8);
      expect(bestGroups(rng.shuffle(hand))).toEqual(bestGroups(hand));
    }
  });

  it("agrees with a plain search over 2,000 hands of 7 and 8", () => {
    const rng = makeRng(9);
    // Half from two suits, so that groups are common.
    const decks = [
      Array.from({ length: DECK40 }, (_, id) => id),
      Array.from({ length: 20 }, (_, id) => id),
    ];
    for (let i = 0; i < 2000; i++) {
      const hand = rng.shuffle(decks[i % 2]!).slice(0, i % 4 < 2 ? 7 : 8);
      const least = slow(hand);
      expect(bestGroups(hand).points).toBe(least);
      expect(looseOf(hand)).toBe(least);
      const found = bestGroups(hand);
      expect(total(found.loose)).toBe(found.points);
      expect([...found.groups.flat(), ...found.loose].sort()).toEqual([...hand].sort());
      expect(looseAfterDrop(hand)).toBe(
        Math.min(...hand.map((out) => looseOf(hand.filter((c) => c !== out)))),
      );
    }
  });
});

describe("128 rummy laying off", () => {
  const laid = (closer: string, hand: string) => {
    const result = layOff(bestGroups(cards(closer)).groups, cards(hand));
    return [result.laid.sort((a, b) => a - b), result.points];
  };

  it("adds the fourth card of a set", () => {
    expect(laid("S5 B5 O5", "C5 S1")).toEqual([[card("C5")], 1]);
  });

  it("extends a run at both ends, one card after another", () => {
    expect(laid("O3 O4 O5", "O2 O6 O7 B1")).toEqual([cards("O2 O6 O7"), 1]);
    expect(laid("O3 O4 O5", "O1 O2")).toEqual([cards("O1 O2"), 0]);
  });

  it("places a card that fits a set and a run wherever more follows", () => {
    // C5 fits the fives and the run C2 C3 C4; on the run it lets C6 follow.
    expect(laid("S5 B5 O5 C2 C3 C4", "C5 C6")).toEqual([cards("C5 C6"), 0]);
  });

  it("keeps the other hand's own groups when that leaves fewer points", () => {
    const result = layOff(bestGroups(cards("O3 O4 O5")).groups, cards("O6 S6 B6 C12"));
    expect(result.groups).toEqual([cards("S6 B6 O6")]);
    expect(result.points).toBe(10);
  });

  it("breaks an own group when laying off saves more", () => {
    // Four sixes would leave the 7 loose; three of them and the run leave nothing.
    const result = layOff(bestGroups(cards("O3 O4 O5")).groups, cards("O6 O7 S6 B6 C6"));
    expect(result.laid.sort((a, b) => a - b)).toEqual(cards("O6 O7"));
    expect(result.groups).toEqual([cards("S6 B6 C6")]);
    expect(result.points).toBe(0);
  });
});
