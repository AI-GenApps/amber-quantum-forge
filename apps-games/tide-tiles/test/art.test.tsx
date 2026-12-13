import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { MAX_TIER } from "@web-games/tide-tiles-core";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { ArtImage } from "../src/art/ArtImage";
import { GLYPH_COUNT, Glyph } from "../src/art/glyphs";
import { artUrl, bundledArt, SLOT_IDS, type SlotId, TILE_SLOT_IDS } from "../src/art/slots";

const ART_DIR = resolve(process.cwd(), "src/art/files");

/** A slot id that has no file in `src/art/files`, whatever artwork ships. */
const UNSHIPPED = "tile-99" as SlotId;

afterEach(() => document.body.replaceChildren());

const mountNode = async (node: preact.ComponentChild): Promise<HTMLElement> => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  await act(() => render(node, host));
  return host;
};

describe("art slots", () => {
  it("declares one slot per tile tier plus key art, backdrop and the daily medallion", () => {
    expect(TILE_SLOT_IDS).toHaveLength(MAX_TIER);
    expect(SLOT_IDS).toContain("key-art");
    expect(SLOT_IDS).toContain("backdrop");
    expect(SLOT_IDS).toContain("daily-medallion");
  });

  it("finds bundled files by slot name and leaves empty slots to the fallback", () => {
    const bundled = bundledArt({
      "./files/tile-3.webp": "/assets/tile-3-abc.webp",
      "./files/key-art.png": "/assets/k.png",
    });
    expect(artUrl("tile-3", bundled)).toBe("/assets/tile-3-abc.webp");
    expect(artUrl("key-art", bundled)).toBe("/assets/k.png");
    expect(artUrl("tile-4", bundled)).toBeNull();
    expect(artUrl(UNSHIPPED)).toBeNull();
  });

  it("ships a file for every slot, named so the bundler finds it by slot id", () => {
    const shipped = new Map(
      readdirSync(ART_DIR).map((file) => [file.replace(/\.[a-z]+$/, ""), `/assets/${file}`]),
    );
    for (const slot of SLOT_IDS) {
      expect(artUrl(slot, shipped), slot).toMatch(new RegExp(`^/assets/${slot}\\.(webp|png|jpg)$`));
    }
  });

  it("draws the fallback when a slot has no file", async () => {
    const host = await mountNode(
      <ArtImage slot={UNSHIPPED} fallback={<span data-fallback>drawn</span>} />,
    );
    expect(host.querySelector("[data-fallback]")).toBeTruthy();
    expect(host.querySelector("img")).toBeNull();
  });
});

describe("code-drawn glyphs", () => {
  it("has a different drawing for every tier", async () => {
    expect(GLYPH_COUNT).toBe(MAX_TIER);
    const drawings = new Set<string>();
    for (let tier = 1; tier <= MAX_TIER; tier += 1) {
      const host = await mountNode(<Glyph tier={tier} />);
      const svg = host.querySelector("svg");
      expect(svg?.getAttribute("aria-hidden")).toBe("true");
      drawings.add(svg?.innerHTML ?? "");
      host.remove();
    }
    expect(drawings.size).toBe(MAX_TIER);
  });
});
