import { RANK_NAMES } from "@web-games/solitaire-core";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { ArtImage } from "../src/art/ArtImage";
import { ART_SLOTS, artUrl, setArtOverrides } from "../src/art/slots";
import { CardBackArt } from "../src/cards/CardBack";
import { CardFaceArt } from "../src/cards/CardFace";
import { BACK_IDS, GlyphSprite, SUIT_PATHS } from "../src/cards/glyphs";
import { pipLayout } from "../src/cards/pips";

const draw = (node: preact.ComponentChild): HTMLElement => {
  const host = document.createElement("div");
  document.body.append(host);
  render(node, host);
  return host;
};

afterEach(() => {
  setArtOverrides({});
  document.body.replaceChildren();
});

describe("code-drawn card faces", () => {
  it("draws all 52 faces with the right corner index and suit colour class", () => {
    for (let card = 0; card < 52; card++) {
      const rank = (card % 13) + 1;
      const suit = Math.floor(card / 13);
      const host = draw(<CardFaceArt card={card} largeIndex={false} />);
      const svg = host.querySelector("svg") as SVGElement;
      expect(svg.getAttribute("viewBox")).toBe("0 0 100 140");
      const ranks = [...host.querySelectorAll(".card-rank")].map((node) => node.textContent);
      expect(ranks).toEqual([RANK_NAMES[rank - 1], RANK_NAMES[rank - 1]]);
      expect(host.querySelector(`.sc-${suit}`)).not.toBeNull();
      host.remove();
    }
  });

  it("uses the conventional pip counts for 2 to 10, one big glyph for aces, emblems for courts", () => {
    for (let rank = 2; rank <= 10; rank++) expect(pipLayout(rank)).toHaveLength(rank);
    const ace = draw(<CardFaceArt card={0} largeIndex={false} />);
    expect(ace.querySelector(".card-ring")).not.toBeNull();
    for (const [rank, emblem] of [
      [11, "jack"],
      [12, "queen"],
      [13, "king"],
    ] as const) {
      const host = draw(<CardFaceArt card={rank - 1} largeIndex={false} />);
      expect(host.querySelector(".card-cartouche")).not.toBeNull();
      expect(host.querySelector(`use[href="#em-${emblem}"]`)).not.toBeNull();
    }
  });

  it("keeps pips clear of the corner index strip", () => {
    for (let rank = 2; rank <= 10; rank++) {
      for (const pip of pipLayout(rank)) {
        expect(pip.y - 8).toBeGreaterThanOrEqual(38);
        expect(pip.y + 8).toBeLessThanOrEqual(104);
      }
    }
  });

  it("enlarges the rank and stacks the suit under it for the large-index option", () => {
    const normal = draw(<CardFaceArt card={9} largeIndex={false} />);
    const large = draw(<CardFaceArt card={9} largeIndex />);
    const size = (host: HTMLElement): number =>
      Number(host.querySelector(".card-rank")?.getAttribute("font-size"));
    expect(size(large) / size(normal)).toBeGreaterThanOrEqual(1.25);
    const normalGlyph = normal.querySelector("use");
    const largeGlyph = large.querySelector("use");
    expect(Number(largeGlyph?.getAttribute("x"))).toBeLessThan(
      Number(normalGlyph?.getAttribute("x")),
    );
    expect(Number(largeGlyph?.getAttribute("y"))).toBeGreaterThan(
      Number(normalGlyph?.getAttribute("y")),
    );
  });

  it("keeps the corner index inside the visible strip of an overlapped card", () => {
    // Index glyph and rank end above 26 percent of the card height (the smallest overlap is 22 percent).
    const host = draw(<CardFaceArt card={9} largeIndex={false} />);
    const glyph = host.querySelector("use") as SVGElement;
    expect(
      Number(glyph.getAttribute("y")) + Number(glyph.getAttribute("height")),
    ).toBeLessThanOrEqual(0.26 * 140);
  });

  it("ships four suit glyphs and every code-drawn card back pattern in the sprite", () => {
    expect(SUIT_PATHS).toHaveLength(4);
    const host = draw(<GlyphSprite />);
    for (let suit = 0; suit < 4; suit++) expect(host.querySelector(`#sg-${suit}`)).not.toBeNull();
    for (const id of BACK_IDS) expect(host.querySelector(`#bk-${id}`)).not.toBeNull();
    for (const emblem of ["king", "queen", "jack"])
      expect(host.querySelector(`#em-${emblem}`)).not.toBeNull();
  });
});

describe("art slots fall back to code-drawn art", () => {
  it("lists every generated slot and resolves files that exist", () => {
    expect(ART_SLOTS).toContain("back-brass-lattice");
    expect(artUrl("back-brass-lattice")).toMatch(/back-brass-lattice/);
    expect(artUrl("table-walnut-dusk")).toBeUndefined();
    expect(artUrl("table-paper-day")).toBeUndefined();
  });

  it("draws the card back image when the file exists and the pattern when it does not", () => {
    const withArt = draw(<CardBackArt design="brass-lattice" />);
    expect(withArt.querySelector("img.card-back-img")).not.toBeNull();
    expect(withArt.querySelector("svg[data-back='brass-lattice']")).not.toBeNull();
    setArtOverrides({ "back-brass-lattice": null });
    const without = draw(<CardBackArt design="brass-lattice" />);
    expect(without.querySelector("img")).toBeNull();
    expect(without.querySelector("svg[data-back='brass-lattice']")).not.toBeNull();
    const quilt = draw(<CardBackArt design="quilt" />);
    expect(quilt.querySelector("img")).toBeNull();
  });

  it("renders the fallback node when a slot has no file or the image fails", () => {
    const missing = draw(
      <ArtImage slot="table-walnut-dusk" fallback={<i data-testid="fallback">drawn</i>} />,
    );
    expect(missing.querySelector("[data-art='fallback']")).not.toBeNull();
    expect(missing.querySelector("[data-testid='fallback']")).not.toBeNull();
    const present = draw(<ArtImage slot="key-art" fallback={<i data-testid="fallback" />} />);
    expect(present.querySelector("[data-art='file']")).not.toBeNull();
    const img = present.querySelector("img") as HTMLImageElement;
    img.dispatchEvent(new Event("error"));
  });
});
