import { describe, expect, it } from "vitest";
import {
  buildDeck,
  cardKey,
  DECK_SIZE,
  distinctCards,
  STEP_VALUES,
  sameCard,
  unseenCounts,
} from "./index";
import { BACK, SWAP, step } from "./test-helpers";

describe("1 card chase: cards", () => {
  it("builds the 40-card deck: 32 forward, 3 back, 3 swap, 2 launch", () => {
    const deck = buildDeck();
    expect(deck).toHaveLength(40);
    expect(DECK_SIZE).toBe(40);
    const keys = deck.map(cardKey);
    for (const n of STEP_VALUES) expect(keys.filter((k) => k === `s${n}`)).toHaveLength(4);
    expect(keys.filter((k) => k === "back")).toHaveLength(3);
    expect(keys.filter((k) => k === "swap")).toHaveLength(3);
    expect(keys.filter((k) => k === "launch")).toHaveLength(2);
  });

  it("has 11 distinct kinds", () => {
    expect(distinctCards()).toHaveLength(11);
    expect(sameCard(step(5), step(5))).toBe(true);
    expect(sameCard(step(5), step(6))).toBe(false);
    expect(sameCard(BACK, SWAP)).toBe(false);
  });

  it("counts unseen cards from the public discard pile and the shown card", () => {
    const full = unseenCounts([], null);
    expect([...full.values()].reduce((a, b) => a + b, 0)).toBe(40);
    const some = unseenCounts([step(5), step(5), BACK], step(12));
    expect(some.get("s5")).toBe(2);
    expect(some.get("back")).toBe(2);
    expect(some.get("s12")).toBe(3);
    const over = unseenCounts([SWAP, SWAP, SWAP, SWAP], null);
    expect(over.get("swap")).toBe(0);
  });
});
