import { createRng } from "@web-games/kit/rng";
import { expect, test } from "vitest";
import { callNumber, claim, newHousie, validHousie } from "./housie";

test("5000 tickets have three fives, nine sorted decades and a full independent draw", () => {
  for (let seed = 0; seed < 1000; seed++) {
    const c = newHousie([1, 2, 3, 4, 5], createRng(seed));
    expect(validHousie(c)).toBe(true);
    expect(new Set(c.deck).size).toBe(90);
    for (const t of c.tickets) {
      expect(new Set(t.filter(Boolean)).size).toBe(15);
      for (let i = 0; i < 3; i++) expect(t.slice(9 * i, 9 * i + 9).filter(Boolean)).toHaveLength(5);
      for (let i = 0; i < 9; i++) {
        const numbers = [t[i]!, t[i + 9]!, t[i + 18]!].filter(Boolean);
        if (
          !numbers.length ||
          !numbers.every(
            (n, j) =>
              n > 0 &&
              n <= 90 &&
              Math.min(8, Math.floor(n / 10)) === i &&
              (!j || numbers[j - 1]! < n),
          )
        )
          throw Error("Bad decade " + seed);
      }
    }
  }
});
for (const prize of [0, 1, 2, 3, 4])
  test("requires every call for prize " + prize, () => {
    const c = newHousie([1, 2], createRng(7));
    const t = c.tickets[1]!;
    const needed = prize === 4 ? t : t.slice(Math.max(0, prize - 1) * 9, Math.max(1, prize) * 9);
    for (const n of needed.filter(Boolean)) {
      expect(claim(c, 2, prize)).toBe(false);
      c.deck.splice(c.deck.indexOf(n), 1);
      c.deck.push(n);
      callNumber(c);
    }
    expect(claim(c, 2, prize)).toBe(true);
    expect(claim(c, 2, prize)).toBe(false);
    expect(c.rows[1]?.points).toBe(prize === 4 ? 3 : 1);
    expect(validHousie(c)).toBe(true);
  });
for (const n of [2, 3, 4])
  test("Full House breaks only a tie against " + n + " points", () => {
    const c = newHousie([1, 2], createRng(7));
    while (c.deck.length) callNumber(c);
    for (let i = 0; i < n; i++) claim(c, 1, i);
    claim(c, 2, 4);
    expect(c.winner).toBe(n === 4 ? 1 : 2);
    expect(claim(c, 2, 3)).toBe(false);
    expect(validHousie(c)).toBe(true);
  });
