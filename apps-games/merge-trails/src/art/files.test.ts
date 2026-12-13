import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { artUrl, SCENE_SLOT_IDS, SLOT_IDS, tileSlot } from "./slots";

const DIR = join(import.meta.dirname, "files");
const files = readdirSync(DIR).filter((name) => name.endsWith(".webp"));
const known = new Set<string>([...SLOT_IDS, ...SCENE_SLOT_IDS]);
const isTile = (name: string): boolean => /^(tile-|cell-)/.test(name);

describe("bundled art files", () => {
  it("only holds files named after a slot, within the byte caps", () => {
    for (const name of files) {
      expect(known.has(name.replace(/\.webp$/, ""))).toBe(true);
      const bytes = statSync(join(DIR, name)).size;
      expect(bytes).toBeLessThanOrEqual((isTile(name) ? 40 : 400) * 1024);
    }
  });

  it("covers every tile, key and obstacle slot with a transparent square image", async () => {
    for (const id of SLOT_IDS.filter((slot) => isTile(slot))) {
      expect(files).toContain(`${id}.webp`);
      const meta = await sharp(join(DIR, `${id}.webp`)).metadata();
      expect([meta.format, meta.hasAlpha, meta.width, meta.height]).toEqual([
        "webp",
        true,
        256,
        256,
      ]);
    }
  });

  it("falls back to code-drawn art whenever a file is missing", () => {
    const none = new Map<string, string>();
    for (const id of [...SLOT_IDS, ...SCENE_SLOT_IDS]) expect(artUrl(id, none)).toBeNull();
    expect(artUrl(tileSlot(3), new Map([["tile-3.webp", "/x/tile-3.webp"]]))).toBe(
      "/x/tile-3.webp",
    );
    expect(artUrl(tileSlot(4), new Map([["tile-3.webp", "/x/tile-3.webp"]]))).toBeNull();
  });
});
