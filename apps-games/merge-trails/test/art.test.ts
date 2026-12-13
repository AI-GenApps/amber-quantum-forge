import { describe, expect, it } from "vitest";
import { artUrl, SLOT_IDS, tileSlot } from "../src/art/slots";

describe("art slots", () => {
  it("fall back to code-drawn art until a file exists", () => {
    for (const id of SLOT_IDS) expect(artUrl(id, new Map())).toBeNull();
    expect(artUrl("tile-3", new Map([["tile-3.webp", "/x/tile-3.webp"]]))).toBe("/x/tile-3.webp");
    expect(artUrl("tile-4", new Map([["tile-3.webp", "/x/tile-3.webp"]]))).toBeNull();
  });

  it("names a slot per tier and one for the key", () => {
    expect(tileSlot(1)).toBe("tile-1");
    expect(tileSlot(12)).toBe("tile-12");
    expect(tileSlot(13)).toBe("tile-key");
    expect(SLOT_IDS).toHaveLength(17);
  });
});
