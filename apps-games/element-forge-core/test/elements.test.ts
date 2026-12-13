import { describe, expect, it } from "vitest";
import {
  BOARD_SIZE,
  BOOK_MASK,
  CATALYST,
  CELL_COUNT,
  ELEMENT_COUNT,
  ELEMENTS,
  EMPTY,
  isCatalyst,
  isMaterial,
  TOP_TIER,
  tierOf,
} from "../src/index";

describe("the element chain as data", () => {
  it("is exactly 12 materials in the designed order", () => {
    expect(ELEMENTS.map((e) => e.id)).toEqual([
      "pebble",
      "sand",
      "glass",
      "lens",
      "prism",
      "crystal",
      "geode",
      "sapphire",
      "starglass",
      "moonstone",
      "sunstone",
      "forge-heart",
    ]);
    expect(ELEMENTS.map((e) => e.name)).toEqual([
      "Pebble",
      "Sand",
      "Glass",
      "Lens",
      "Prism",
      "Crystal",
      "Geode",
      "Sapphire",
      "Starglass",
      "Moonstone",
      "Sunstone",
      "Forge Heart",
    ]);
    expect(ELEMENTS).toHaveLength(ELEMENT_COUNT);
    expect(ELEMENT_COUNT).toBe(12);
    expect(TOP_TIER).toBe(11);
  });

  it("gives every element a unique slug id, a name and a one-line blurb", () => {
    expect(new Set(ELEMENTS.map((e) => e.id)).size).toBe(ELEMENT_COUNT);
    for (const element of ELEMENTS) {
      expect(element.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(element.name.length).toBeGreaterThan(2);
      expect(element.blurb.length).toBeGreaterThan(10);
      expect(element.blurb).not.toContain("\n");
    }
  });

  it("awards 0 for pebbles and strictly more points for each higher element", () => {
    expect(ELEMENTS[0]?.points).toBe(0);
    expect(ELEMENTS.map((e) => e.points)).toEqual([
      0, 10, 30, 60, 100, 150, 210, 280, 360, 450, 550, 660,
    ]);
    for (let tier = 1; tier < ELEMENT_COUNT; tier += 1) {
      expect(ELEMENTS[tier]?.points).toBe(5 * tier * (tier + 1));
      expect(ELEMENTS[tier]?.points).toBeGreaterThan(ELEMENTS[tier - 1]?.points ?? 0);
    }
  });

  it("uses no numbers as tile names", () => {
    for (const element of ELEMENTS) expect(element.name).not.toMatch(/\d/);
  });

  it("has a 4x4 board and a book mask with one bit per element", () => {
    expect(BOARD_SIZE).toBe(4);
    expect(CELL_COUNT).toBe(16);
    expect(BOOK_MASK).toBe(0b1111_1111_1111);
  });

  it("classifies cell values", () => {
    expect(isMaterial(EMPTY)).toBe(false);
    expect(isMaterial(1)).toBe(true);
    expect(isMaterial(12)).toBe(true);
    expect(isMaterial(CATALYST)).toBe(false);
    expect(isCatalyst(CATALYST)).toBe(true);
    expect(isCatalyst(12)).toBe(false);
    expect([EMPTY, 1, 12, CATALYST].map(tierOf)).toEqual([-1, 0, 11, -1]);
  });
});
