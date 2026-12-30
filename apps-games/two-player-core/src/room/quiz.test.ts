import { createRng } from "@web-games/kit/rng";
import { expect, test } from "vitest";
import { answerQuiz, newQuiz, tickQuiz, validQuiz } from "./quiz";

const bank = Array.from({ length: 30 }, (_, i) => ({
  id: String(i),
  category: String(i % 6),
  level: i < 12 ? 1 : i < 24 ? 2 : 3,
  q: "Question " + i,
  options: ["yes", "no", "maybe", "never"],
  answer: 0,
}));
function start() {
  const c = newQuiz([1, 2], createRng(32), bank, []);
  tickQuiz(c, [1, 2], 0, undefined, false);
  tickQuiz(c, [1, 2], 3000, 3000, false);
  return c;
}
test("300 games exhaust each pool, preserve difficulty and reshuffle correct options", () => {
  const used: string[] = [];
  const answers = new Set<number>();
  for (let i = 0; i < 300; i++) {
    const c = newQuiz([1, 2], createRng(i), bank, used);
    expect(new Set(used).size).toBe(10 * ((i % 3) + 1));
    expect(c.deck.map((q) => q.level)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3]);
    for (const q of c.deck) {
      answers.add(q.answer);
      expect(q.options[q.answer]).toBe("yes");
    }
    expect(validQuiz(c, false)).toBe(true);
  }
  expect(answers.size).toBe(4);
});
test.each([
  [15000, 1000],
  [7500, 750],
  [149, 500],
  [150, 510],
  [1, 500],
  [0, 0],
  [15001, 0],
])("speed with %i ms left", (remaining, points) => {
  const c = start();
  expect(answerQuiz(c, 1, 1, c.deck[0]!.answer, remaining!)).toBe(!!points);
  expect(c.rows[0]!.gain).toBe(points);
});
test("last online answer closes, misses score zero and an empty room holds the next question", () => {
  const c = start();
  expect(answerQuiz(c, 1, 1, (c.deck[0]!.answer + 1) % 4, 500)).toBe(true);
  expect(tickQuiz(c, [1, 2], 17500, 18000, false)).toBe(18000);
  expect(tickQuiz(c, [1], 17500, 18000, false)).toBe(22500);
  expect(c.rows.map((r) => r.points)).toEqual([0, 0]);
  expect(tickQuiz(c, [], 22500, 22500, false)).toBeUndefined();
  expect(tickQuiz(c, [2], 35000, undefined, false)).toBe(38000);
});
