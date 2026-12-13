import { CELL_COUNT, cellCenter } from "@web-games/hex-hive-core";
import { createMotion } from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { ArtImage } from "../src/art/ArtImage";
import { resolveSlot, TILE_SLOT_IDS } from "../src/art/slots";
import { Board } from "../src/board/Board";
import { Bursts } from "../src/board/Bursts";
import {
  BOARD_ASPECT,
  cellBox,
  offsetBetween,
  TILE_HEIGHT_PCT,
  TILE_WIDTH_PCT,
} from "../src/board/geometry";
import { TileFace } from "../src/board/Tile";
import { describeMove } from "../src/game/announce";
import { emptyLabel, tileLabel } from "../src/game/labels";
import { TILE_FILLS } from "../src/theme/palette";

const hosts: HTMLElement[] = [];
const mountNode = async (node: preact.ComponentChild): Promise<HTMLElement> => {
  const host = document.createElement("div");
  document.body.append(host);
  hosts.push(host);
  await act(async () => {
    render(node, host);
  });
  return host;
};
afterEach(() => {
  for (const host of hosts.splice(0)) {
    render(null, host);
    host.remove();
  }
});

describe("board geometry", () => {
  it("puts the 19 tile boxes inside the board and keeps them apart", () => {
    const seen = new Set<string>();
    for (let cell = 0; cell < CELL_COUNT; cell += 1) {
      const { left, top } = cellBox(cell);
      expect(left).toBeGreaterThanOrEqual(-0.001);
      expect(top).toBeGreaterThanOrEqual(-0.001);
      expect(left + TILE_WIDTH_PCT).toBeLessThanOrEqual(100.001);
      expect(top + TILE_HEIGHT_PCT).toBeLessThanOrEqual(100.001);
      seen.add(`${left.toFixed(2)},${top.toFixed(2)}`);
    }
    expect(seen.size).toBe(CELL_COUNT);
    expect(BOARD_ASPECT).toBeCloseTo(0.9238, 3);
  });

  it("offsets a tile back onto the cell it came from", () => {
    // From the centre (cell 9) to its S neighbour: one hexagon height, in the tile's own units.
    expect(offsetBetween(9, 9)).toBe("translate(0%, 0%)");
    const centre = cellCenter(9);
    expect(centre).toEqual({ x: 0, y: 0 });
    const match = /translate\(([-\d.e]+)%, ([-\d.e]+)%\)/.exec(offsetBetween(9, 14));
    expect(Number(match?.[1])).toBeCloseTo(0, 5);
    expect(Math.abs(Number(match?.[2]))).toBeGreaterThan(0);
  });
});

describe("labels and announcements", () => {
  it("describes tiles and empty cells by tier, name, row and position", () => {
    expect(tileLabel(4, 0)).toBe("Honey, tier 4, row 1, position 1");
    expect(tileLabel(10, 9)).toBe("Queen, tier 10, row 3, position 3");
    expect(emptyLabel(18)).toBe("Empty cell, row 5, position 3");
  });

  it("announces slides, merges, new tiles, milestones and the end", () => {
    const text = describeMove(
      0,
      [
        { type: "merge", from: [0, 1], to: 0, tier: 3, gain: 8 },
        { type: "spawn", cell: 4, tier: 1 },
        { type: "milestone", tier: 3 },
        { type: "gameOver" },
      ],
      52,
    );
    expect(text).toBe(
      "Slid north-east. Merged one pair into Wax. New Pollen tile. New highest tile: Wax. No moves left. Game over. Score 52.",
    );
  });
});

describe("board", () => {
  const tile = (id: number, cell: number, tier: number, extra: Record<string, unknown> = {}) => ({
    id,
    cell,
    tier,
    from: null,
    fresh: null,
    ...extra,
  });

  it("draws labelled tiles, hides ghosts from assistive tech and forwards swipes", async () => {
    const swipes: number[] = [];
    const motion = createMotion(true);
    const host = await mountNode(
      <Board
        tiles={[tile(1, 3, 2), tile(2, 8, 5)]}
        ghosts={[{ id: 9, from: 4, to: 3, tier: 1 }]}
        bursts={[]}
        seq={1}
        palette="honey"
        motion={motion}
        onSwipe={(direction) => swipes.push(direction)}
      />,
    );
    const tiles = host.querySelectorAll(".hh-tile[role='img']");
    expect(tiles).toHaveLength(2);
    expect(tiles[0]?.getAttribute("aria-label")).toContain("Nectar, tier 2");
    expect(host.querySelector(".hh-ghost")?.getAttribute("aria-hidden")).toBe("true");
    expect(host.querySelectorAll(".hh-slot")).toHaveLength(19);
    const board = host.querySelector("[data-testid='board']") as HTMLElement;
    board.dispatchEvent(
      new PointerEvent("pointerdown", { clientX: 0, clientY: 0, pointerId: 1, bubbles: true }),
    );
    board.dispatchEvent(
      new PointerEvent("pointerup", { clientX: 0, clientY: 80, pointerId: 1, bubbles: true }),
    );
    expect(swipes).toEqual([2]);
  });

  it("draws honey drops only when motion is allowed", async () => {
    const burst = [{ cell: 9, tier: 6, big: false }];
    const calm = await mountNode(<Bursts bursts={burst} seq={1} motion={createMotion(true)} />);
    expect(calm.querySelector(".hh-burst")).toBeNull();
    const lively = await mountNode(<Bursts bursts={burst} seq={1} motion={createMotion(false)} />);
    expect(lively.querySelectorAll(".hh-burst")).toHaveLength(1);
    expect(lively.querySelectorAll(".hh-spark")).toHaveLength(6);
  });
});

describe("art slots", () => {
  it("falls back to code-drawn art for every slot while no file is bundled", async () => {
    expect(TILE_SLOT_IDS).toHaveLength(14);
    expect(resolveSlot("tile-3", new Map()).kind).toBe("fallback");
    const host = await mountNode(<ArtImage slot="key-art" files={new Map()} />);
    expect(host.querySelector("[data-art='key-art'] svg")).not.toBeNull();
    const tileHost = await mountNode(<TileFace tier={4} palette="honey" files={new Map()} />);
    expect(tileHost.querySelector("polygon")).not.toBeNull();
    expect(tileHost.querySelector("text")?.textContent).toBe("4");
  });

  it("uses a bundled file when the slot has one", async () => {
    const files = new Map([
      ["tile-4", "/art/tile-4.webp"],
      ["key-art", "/art/key-art.webp"],
    ]);
    expect(resolveSlot("tile-4", files)).toEqual({ kind: "file", url: "/art/tile-4.webp" });
    const tileHost = await mountNode(<TileFace tier={4} palette="honey" files={files} />);
    expect(tileHost.querySelector("image")?.getAttribute("href")).toBe("/art/tile-4.webp");
    expect(tileHost.querySelector("text")?.textContent).toBe("4");
    const host = await mountNode(<ArtImage slot="key-art" alt="Hive" files={files} />);
    expect(host.querySelector("img")?.getAttribute("src")).toBe("/art/key-art.webp");
  });

  it("draws the tile from the safe luminance ramp, never the art, when the safe palette is on", async () => {
    const files = new Map([["tile-4", "/art/tile-4.webp"]]);
    const host = await mountNode(<TileFace tier={4} palette="safe" files={files} />);
    expect(host.querySelector("image")).toBeNull();
    expect(host.querySelector("polygon")?.getAttribute("fill")).toBe(TILE_FILLS.safe[3]);
    expect(host.querySelector("text")?.textContent).toBe("4");
    const honey = await mountNode(<TileFace tier={4} palette="honey" files={files} />);
    expect(honey.querySelector("image")).not.toBeNull();
  });
});
