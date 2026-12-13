import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArtImage } from "../src/art/ArtImage";

// The test bundler does not expand the art glob, so stand in for a shipped slot explicitly.
vi.mock("../src/art/slots", () => ({
  artUrl: (slot: string) => (slot === "tile-1" ? "/assets/tile-1-abc.webp" : null),
}));

afterEach(() => document.body.replaceChildren());

const mountNode = async (node: preact.ComponentChild): Promise<HTMLElement> => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  await act(() => render(node, host));
  return host;
};

describe("ArtImage", () => {
  it("draws the artwork when a slot ships a file, and falls back if the file fails to load", async () => {
    const host = await mountNode(
      <ArtImage slot="tile-1" fallback={<span data-fallback>drawn</span>} />,
    );
    const img = host.querySelector("img");
    expect(img?.getAttribute("src")).toBe("/assets/tile-1-abc.webp");
    expect(host.querySelector("[data-fallback]")).toBeNull();
    await act(() => {
      img?.dispatchEvent(new Event("error"));
    });
    expect(host.querySelector("[data-fallback]")).toBeTruthy();
    expect(host.querySelector("img")).toBeNull();
  });

  it("draws the fallback for a slot with no file", async () => {
    const host = await mountNode(
      <ArtImage slot="tile-2" fallback={<span data-fallback>drawn</span>} />,
    );
    expect(host.querySelector("[data-fallback]")).toBeTruthy();
    expect(host.querySelector("img")).toBeNull();
  });
});
