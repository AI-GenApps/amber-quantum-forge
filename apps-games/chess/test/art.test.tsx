import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { ArtImage } from "../src/art/ArtImage";
import { ART_SLOTS, bundledArtUrls, PORTRAIT_SLOTS, resolveSlot, SLOT_IDS } from "../src/art/slots";

afterEach(() => {
  document.body.replaceChildren();
});

describe("art slots", () => {
  it("lists the 13 slot ids of the assets index with unique webp files", () => {
    expect(SLOT_IDS).toHaveLength(13);
    expect(new Set(SLOT_IDS).size).toBe(13);
    expect(ART_SLOTS.map((entry) => entry.id)).toEqual([...SLOT_IDS]);
    for (const entry of ART_SLOTS) expect(entry.file).toBe(`${entry.id}.webp`);
    expect(Object.values(PORTRAIT_SLOTS)).toHaveLength(5);
    for (const id of Object.values(PORTRAIT_SLOTS)) expect(SLOT_IDS).toContain(id);
  });

  it("falls back to code-drawn art when no file is delivered", () => {
    for (const id of SLOT_IDS) expect(resolveSlot(id, new Map()).kind, id).toBe("fallback");
    expect(bundledArtUrls(new Map())).toEqual([]);
  });

  it("uses a delivered file as soon as one exists", () => {
    const files = new Map([["portrait-club.webp", "/assets/portrait-club-abc.webp"]]);
    expect(resolveSlot("portrait-club", files)).toMatchObject({
      kind: "file",
      url: "/assets/portrait-club-abc.webp",
    });
    expect(resolveSlot("portrait-master", files).kind).toBe("fallback");
    expect(bundledArtUrls(files)).toEqual(["/assets/portrait-club-abc.webp"]);
    expect(
      bundledArtUrls(
        new Map([
          ["icon.webp", "/x.webp"],
          ["feature-graphic.webp", "/y.webp"],
        ]),
      ),
    ).toEqual([]);
  });

  it("renders every slot as a code-drawn fallback with no file present", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    await act(() =>
      render(
        <div>
          {SLOT_IDS.map((id) => (
            <ArtImage
              key={id}
              slot={id}
              files={new Map()}
              alt={id === "daily-medallion" ? "Medallion" : ""}
            />
          ))}
        </div>,
        container,
      ),
    );
    for (const id of SLOT_IDS) {
      const node = container.querySelector(`[data-art="${id}"]`);
      expect(node, id).not.toBeNull();
      expect(node?.querySelector("svg, span, div"), id).not.toBeNull();
    }
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.querySelector('[data-art="daily-medallion"]')?.getAttribute("role")).toBe(
      "img",
    );
    expect(container.querySelector('[data-art="icon"]')?.getAttribute("aria-hidden")).toBe("true");
  });

  it("renders an img for a delivered file and keeps its size", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    await act(() =>
      render(
        <ArtImage
          slot="portrait-novice"
          alt="Pip"
          files={new Map([["portrait-novice.webp", "/p.webp"]])}
        />,
        container,
      ),
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("/p.webp");
    expect(img?.getAttribute("alt")).toBe("Pip");
    expect(img?.getAttribute("width")).toBe("96");
  });

  it("draws different fallbacks for the five portraits", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    await act(() =>
      render(
        <div>
          {Object.values(PORTRAIT_SLOTS).map((id) => (
            <ArtImage key={id} slot={id} files={new Map()} />
          ))}
        </div>,
        container,
      ),
    );
    const markup = new Set(
      Array.from(container.querySelectorAll("[data-art]")).map((node) => node.innerHTML),
    );
    expect(markup.size).toBe(5);
  });
});
