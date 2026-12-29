import { expect, test } from "vitest";
import { tableLayout } from "./layout";

test("landscape cards fit beside Claim even on a full table", () => {
  const { cols, cardW, cardH } = tableLayout(21, 844 - 240, 298, "dock");
  expect(cardW).toBeGreaterThanOrEqual(44);
  expect(cols * cardW + 6 * (cols - 1)).toBeLessThanOrEqual(844 - 260);
  expect(cardH * 3 + 28).toBeLessThanOrEqual(298);
});

test("the largest online table clears the edges of a narrow phone", () => {
  const { cols, cardW, cardH } = tableLayout(21, 320, 476, "stack");
  expect(cardW).toBeGreaterThanOrEqual(44);
  expect(cols * cardW + 6 * (cols - 1)).toBeLessThanOrEqual(300);
  expect(cardH * 4 + 18 + 122).toBeLessThanOrEqual(476);
});
