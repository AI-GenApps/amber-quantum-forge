import { describe, expect, it } from "vitest";
import { decodeInts, encodeInts, MAX_ENCODED_LENGTH } from "../src/index";

describe("move codec", () => {
  it("writes values below 32 as one character", () => {
    expect(encodeInts([0, 1, 31])).toHaveLength(3);
    expect(encodeInts([])).toBe("");
  });

  it("round-trips small and large integers", () => {
    const values = [0, 5, 31, 32, 33, 1023, 1024, 65535, 2 ** 40, Number.MAX_SAFE_INTEGER];
    expect(decodeInts(encodeInts(values))).toEqual(values);
  });

  it("holds a 15000-move game well within 20 KB", () => {
    const moves = Array.from({ length: 15000 }, (_, i) => i % 6);
    expect(encodeInts(moves).length).toBeLessThanOrEqual(MAX_ENCODED_LENGTH);
  });

  it("rejects values that cannot be encoded", () => {
    expect(() => encodeInts([-1])).toThrow(RangeError);
    expect(() => encodeInts([1.5])).toThrow(RangeError);
    expect(() => encodeInts([Number.NaN])).toThrow(RangeError);
  });

  it("rejects foreign characters, truncation, long strings and non-canonical spellings", () => {
    expect(decodeInts("A B")).toBeNull();
    expect(decodeInts("g")).toBeNull();
    expect(decodeInts("gA")).toBeNull();
    expect(decodeInts("A".repeat(MAX_ENCODED_LENGTH + 1))).toBeNull();
    expect(decodeInts(42 as unknown as string)).toBeNull();
    expect(decodeInts("g".repeat(12))).toBeNull();
    expect(decodeInts(`${"w".repeat(12)}A`)).toBeNull();
  });
});
