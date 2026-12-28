import { expect, it } from "vitest";
import { partyRoll, startParty } from "./party";

const { createRng } = await import("@web-games/kit");

for (const count of [2, 3, 4, 5]) {
  it("runs a complete party with " + count + " people", () => {
    const seats = Array.from({ length: count }, (_, i) => i + 1);
    const rng = createRng(11);
    let b = startParty(seats, 1);
    expect(partyRoll(b, 2, 0, rng)).toBe(b);
    while (!b.winner && b.move < 2000) {
      const before = b;
      b = partyRoll(b, b.turn, b.move, rng);
      expect(partyRoll(b, b.turn, before.move, rng)).toBe(b);
      expect(b.move).toBe(before.move + 1);
    }
    expect(b.winner).toBe(b.turn);
    expect(b.positions[b.turn - 1]).toBe(100);
    expect(partyRoll(b, b.turn, b.move, rng)).toBe(b);
    expect(startParty(seats, 2).turn).toBe(2);
  });
}
it("rejects duplicated seats and rotates across empty seats", () => {
  expect(() => startParty([1, 1], 1)).toThrow();
  expect(startParty([1, 4, 5], 2).turn).toBe(4);
});
