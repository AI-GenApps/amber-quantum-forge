import { describe, expect, it } from "vitest";
import { dailySeedFor, fnv1a, isUtcDate, toSeed, utcDateOf } from "../src/index";

describe("seeds", () => {
  it("hashes text to a stable unsigned 32-bit value", () => {
    expect(fnv1a("")).toBe(0x811c9dc5);
    expect(fnv1a("a")).toBe(0xe40c292c);
    expect(fnv1a("anything")).toBeGreaterThanOrEqual(0);
  });

  it("coerces numbers to seeds", () => {
    expect(toSeed(-1)).toBe(0xffffffff);
    expect(toSeed(2 ** 32 + 5)).toBe(5);
    expect(toSeed(Number.NaN)).toBe(0);
    expect(toSeed(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("accepts real calendar dates only", () => {
    expect(isUtcDate("2026-02-28")).toBe(true);
    expect(isUtcDate("2028-02-29")).toBe(true);
    expect(isUtcDate("2026-02-29")).toBe(false);
    expect(isUtcDate("2026-13-01")).toBe(false);
    expect(isUtcDate("2026-1-01")).toBe(false);
    expect(isUtcDate(20260101)).toBe(false);
  });

  it("formats the UTC date of a timestamp", () => {
    expect(utcDateOf(Date.UTC(2026, 11, 13, 23, 59, 59))).toBe("2026-12-13");
  });

  it("derives a daily seed per game and date, and rejects bad dates", () => {
    expect(dailySeedFor("g", "2026-12-13")).toBe(dailySeedFor("g", "2026-12-13"));
    expect(dailySeedFor("g", "2026-12-13")).not.toBe(dailySeedFor("g", "2026-12-14"));
    expect(dailySeedFor("g", "2026-12-13")).not.toBe(dailySeedFor("h", "2026-12-13"));
    expect(() => dailySeedFor("g", "tomorrow")).toThrow(RangeError);
  });
});
