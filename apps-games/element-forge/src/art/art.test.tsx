import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ELEMENTS } from "@web-games/element-forge-core";
import { type ComponentChild, render } from "preact";
import { act } from "preact/test-utils";
import { describe, expect, it } from "vitest";
import { ArtImage } from "./ArtImage";
import { CATALYST_ART_ID, sceneArtUrl, TILE_ART_FILES, tileArtUrl } from "./slots";
import { TileArt } from "./TileArt";

const FILES = join(import.meta.dirname, "files");
const TILE_MAX = 40 * 1024;
const OTHER_MAX = 400 * 1024;

describe("generated art files", () => {
  it("has one bundled tile image for every material and the catalyst", () => {
    for (const element of ELEMENTS) expect(tileArtUrl(element.id), element.id).not.toBeNull();
    expect(tileArtUrl(CATALYST_ART_ID)).not.toBeNull();
    expect(Object.keys(TILE_ART_FILES)).toHaveLength(13);
    expect(tileArtUrl("not-an-element")).toBeNull();
  });

  it("ships WebP files within the byte caps", () => {
    const names = readdirSync(FILES);
    expect(names.length).toBeGreaterThanOrEqual(16);
    for (const name of names) {
      const bytes = readFileSync(join(FILES, name));
      expect(name.endsWith(".webp"), name).toBe(true);
      expect(bytes.subarray(0, 4).toString("latin1"), name).toBe("RIFF");
      expect(bytes.subarray(8, 12).toString("latin1"), name).toBe("WEBP");
      expect(statSync(join(FILES, name)).size, name).toBeLessThanOrEqual(
        name.startsWith("tile-") ? TILE_MAX : OTHER_MAX,
      );
    }
  });
});

function mount(node: ComponentChild): HTMLElement {
  const container = document.createElement("div");
  document.body.append(container);
  act(() => render(node, container));
  return container;
}

function failImage(img: Element | null): void {
  act(() => {
    img?.dispatchEvent(new Event("error"));
  });
}

describe("art with fallbacks", () => {
  it("draws the bundled tile image, then the code drawing when the image fails", () => {
    const container = mount(<TileArt tier={0} />);
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(container.querySelector("svg")).toBeNull();
    failImage(img);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("draws the catalyst image for tier -1", () => {
    const container = mount(<TileArt tier={-1} />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(tileArtUrl(CATALYST_ART_ID));
  });

  it("shows a scene image, or the fallback when the slot has no file or fails", () => {
    const withFile = mount(<ArtImage slot="key-art" fallback={<i data-fallback />} />);
    expect(withFile.querySelector("img")).not.toBeNull();
    failImage(withFile.querySelector("img"));
    expect(withFile.querySelector("[data-fallback]")).not.toBeNull();

    const none = new Map<string, string>();
    expect(sceneArtUrl("board-backdrop", none)).toBeNull();
    const missing = mount(
      <ArtImage slot="board-backdrop" files={none} fallback={<i data-fallback />} />,
    );
    expect(missing.querySelector("img")).toBeNull();
    expect(missing.querySelector("[data-fallback]")).not.toBeNull();
  });
});
