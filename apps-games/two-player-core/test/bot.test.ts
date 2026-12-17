import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../src/bot";

describe("bot levels", () => {
  it("has three levels, easy to hard", () => {
    expect(BOT_LEVELS).toEqual([1, 2, 3]);
  });
});
