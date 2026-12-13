import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SLOT_IDS, slotUrl, TIER_SLOT_COUNT, TILE_ART_SHIPPED, tileSlot } from "./slots";

const FILES = join(import.meta.dirname, "files");
const TILE_CAP = 40 * 1024;
const OTHER_CAP = 400 * 1024;

const isWebp = (path: string): boolean => {
  const head = readFileSync(path).subarray(0, 12);
  return head.toString("ascii", 0, 4) === "RIFF" && head.toString("ascii", 8, 12) === "WEBP";
};

describe("bundled art files", () => {
  const names = readdirSync(FILES).filter((name) => name.endsWith(".webp"));

  it("only contains files that belong to a known slot", () => {
    for (const name of names) expect(SLOT_IDS).toContain(name.replace(/\.webp$/, ""));
  });

  it("is real WebP within the byte caps", () => {
    for (const name of names) {
      const path = join(FILES, name);
      expect(isWebp(path), name).toBe(true);
      const cap = name.startsWith("tile-") ? TILE_CAP : OTHER_CAP;
      expect(statSync(path).size, name).toBeLessThanOrEqual(cap);
    }
  });

  it("covers every tier tile, the key art and the backdrop", () => {
    for (let tier = 1; tier <= TIER_SLOT_COUNT; tier++) {
      expect(names, tileSlot(tier)).toContain(`${tileSlot(tier)}.webp`);
    }
    expect(names).toContain("key-art.webp");
    expect(names).toContain("backdrop.webp");
  });
});

describe("slot fallback", () => {
  it("returns undefined, so the code-drawn fallback renders, when a file is missing", () => {
    expect(slotUrl("tile-1", new Map())).toBeUndefined();
    expect(slotUrl("key-art", new Map([["tile-1.webp", "/x.webp"]]))).toBeUndefined();
    expect(slotUrl("tile-1", new Map([["tile-1.webp", "/x.webp"]]))).toBe("/x.webp");
  });
});

describe("tile art hold-back", () => {
  it("keeps the numbered, palette-aware code-drawn tile while tile art is not shipped", () => {
    expect(TILE_ART_SHIPPED).toBe(false);
    for (let tier = 1; tier <= TIER_SLOT_COUNT; tier++) {
      expect(slotUrl(tileSlot(tier))).toBeUndefined();
    }
    expect(slotUrl("key-art")).toBeDefined();
    expect(slotUrl("backdrop")).toBeDefined();
  });
});
