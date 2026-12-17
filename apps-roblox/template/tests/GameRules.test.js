import { describe, expect, test } from "bun:test";
import { addScore } from "../src/shared/GameRules.ts";

describe("addScore", () => {
  test("adds earned points", () => {
    expect(addScore(4, 3)).toBe(7);
  });

  test("ignores negative points", () => {
    expect(addScore(4, -3)).toBe(4);
  });
});
