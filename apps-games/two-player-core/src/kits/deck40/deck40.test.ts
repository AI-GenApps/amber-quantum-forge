import { describe, expect, it } from "vitest";
import { DECK40, number40, rank40, suit40 } from "./index";

describe("40-card deck", () => {
  it("has four suits of ten and no 8 or 9", () => {
    const cards = Array.from({ length: DECK40 }, (_, id) => id);
    for (let suit = 0; suit < 4; suit++) {
      const held = cards.filter((id) => suit40(id) === suit);
      expect(held.map(rank40)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(held.map(number40)).toEqual([1, 2, 3, 4, 5, 6, 7, 10, 11, 12]);
    }
  });
});
