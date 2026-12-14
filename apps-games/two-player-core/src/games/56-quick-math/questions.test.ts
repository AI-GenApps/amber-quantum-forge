import { describe, expect, it } from "vitest";
import { makeRng } from "./helpers.testkit";
import {
  drawDistractors,
  expressionText,
  FIRST_PRODUCT_QUESTION,
  generateQuestion,
  solve,
} from "./questions";

describe("56 quick math: questions", () => {
  it("solves the three operators", () => {
    expect(solve({ a: 7, op: "+", b: 5 })).toBe(12);
    expect(solve({ a: 9, op: "-", b: 4 })).toBe(5);
    expect(solve({ a: 6, op: "x", b: 7 })).toBe(42);
    expect(expressionText({ a: 6, op: "x", b: 7 })).toBe("6 x 7");
  });

  it("uses only + and - with operands 1 to 20 before question 5, never a negative result", () => {
    const rng = makeRng(11);
    for (let i = 0; i < 400; i += 1) {
      const q = generateQuestion(1 + (i % (FIRST_PRODUCT_QUESTION - 1)), rng);
      expect(["+", "-"]).toContain(q.op);
      expect(q.a).toBeGreaterThanOrEqual(1);
      expect(q.a).toBeLessThanOrEqual(20);
      expect(q.b).toBeGreaterThanOrEqual(1);
      expect(q.b).toBeLessThanOrEqual(20);
      expect(solve(q)).toBeGreaterThanOrEqual(1);
    }
  });

  it("brings in multiplication with factors 2 to 12 from question 5 on, and never shows *", () => {
    const rng = makeRng(12);
    const ops = new Set<string>();
    for (let i = 0; i < 400; i += 1) {
      const q = generateQuestion(FIRST_PRODUCT_QUESTION + (i % 10), rng);
      ops.add(q.op);
      expect(expressionText(q)).not.toContain("*");
      if (q.op === "x") {
        for (const factor of [q.a, q.b]) {
          expect(factor).toBeGreaterThanOrEqual(2);
          expect(factor).toBeLessThanOrEqual(12);
        }
      }
    }
    expect([...ops].sort()).toEqual(["+", "-", "x"]);
  });

  it("gives three distinct positive options, the true answer once, wrong ones within 10", () => {
    const rng = makeRng(13);
    for (let i = 0; i < 600; i += 1) {
      const q = generateQuestion(1 + (i % 12), rng);
      const truth = solve(q);
      expect(new Set(q.options).size).toBe(3);
      expect(q.options[q.correct]).toBe(truth);
      expect(q.options.filter((o) => o === truth)).toHaveLength(1);
      for (const option of q.options) {
        expect(option).toBeGreaterThanOrEqual(1);
        if (option !== truth && q.op !== "x")
          expect(Math.abs(option - truth)).toBeLessThanOrEqual(10);
      }
    }
  });

  it("sometimes offers a neighbouring table value as a product distractor", () => {
    const rng = makeRng(14);
    let neighbours = 0;
    for (let i = 0; i < 300; i += 1) {
      const expression = { a: 7, op: "x" as const, b: 8 };
      const wrong = drawDistractors(expression, rng);
      expect(wrong[0]).not.toBe(wrong[1]);
      expect(wrong).not.toContain(56);
      if (wrong.some((value) => [48, 64, 49, 63].includes(value))) neighbours += 1;
    }
    expect(neighbours).toBeGreaterThan(100);
  });

  it("finds distractors even when the answer is 1", () => {
    const wrong = drawDistractors({ a: 2, op: "-", b: 1 }, makeRng(2));
    expect(wrong.every((value) => value >= 2 && value <= 11)).toBe(true);
  });

  it("is deterministic for the same seed", () => {
    expect(generateQuestion(6, makeRng(99))).toEqual(generateQuestion(6, makeRng(99)));
  });
});
