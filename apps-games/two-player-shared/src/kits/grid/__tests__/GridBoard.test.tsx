import { boardFromRows, type Coord, createBoard } from "@web-games/two-player-core/kits/grid";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CELL, GridBoard, isHighlighted } from "../GridBoard";
import { PIECE_COLOURS, PIECE_SHAPES, Piece } from "../Piece";
import { click, mount, settle } from "./helpers";

let current: ReturnType<typeof mount> | null = null;
afterEach(() => {
  current?.unmount();
  current = null;
});
const show = (vnode: Parameters<typeof mount>[0]) => {
  current = mount(vnode);
  return current.host;
};

describe("GridBoard", () => {
  it("draws every cell, sized in whole cells, and one tap target per cell", () => {
    const host = show(<GridBoard board={createBoard(4, 3, 0)} onCellTap={() => undefined} />);
    const svg = host.querySelector("svg");
    expect(svg?.getAttribute("viewBox")).toBe(`0 0 ${4 * CELL} ${3 * CELL}`);
    expect(svg?.getAttribute("data-native")).toBe("true");
    expect(host.querySelectorAll(".grid-cell")).toHaveLength(12);
    expect(host.querySelectorAll(".grid-cell--alt")).toHaveLength(6);
    expect(host.querySelectorAll(".grid-tap")).toHaveLength(12);
  });

  it("can switch the checker pattern off", () => {
    const host = show(<GridBoard board={createBoard(2, 2, 0)} checker={false} />);
    expect(host.querySelectorAll(".grid-cell--alt")).toHaveLength(0);
  });

  it("reports the tapped cell by click and by keyboard", () => {
    const taps: Coord[] = [];
    const host = show(<GridBoard board={createBoard(3, 3, 0)} onCellTap={(at) => taps.push(at)} />);
    click(host.querySelector('[data-testid="grid-board-tap-2-1"]'));
    const target = host.querySelector('[data-testid="grid-board-tap-0-2"]');
    target?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    target?.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    target?.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(taps).toEqual([
      { x: 2, y: 1 },
      { x: 0, y: 2 },
      { x: 0, y: 2 },
    ]);
  });

  it("makes only the listed cells tappable, and none when disabled or without a handler", () => {
    const tap = vi.fn();
    const only = [{ x: 1, y: 1 }];
    const host = show(<GridBoard board={createBoard(3, 3, 0)} tappable={only} onCellTap={tap} />);
    expect(host.querySelectorAll(".grid-tap")).toHaveLength(1);
    current?.rerender(<GridBoard board={createBoard(3, 3, 0)} disabled onCellTap={tap} />);
    expect(host.querySelectorAll(".grid-tap")).toHaveLength(0);
    expect(host.querySelector("svg")?.getAttribute("data-disabled")).toBe("true");
    current?.rerender(<GridBoard board={createBoard(3, 3, 0)} />);
    expect(host.querySelectorAll(".grid-tap")).toHaveLength(0);
    expect(tap).not.toHaveBeenCalled();
  });

  it("draws cell contents and highlights, and names cells for assistive tech", () => {
    const board = boardFromRows([
      ["a", "b"],
      ["c", "d"],
    ]);
    const highlights = [
      { at: { x: 0, y: 0 }, kind: "select" as const },
      { at: { x: 1, y: 0 }, kind: "target" as const },
      { at: { x: 0, y: 1 }, kind: "source" as const },
      { at: { x: 1, y: 1 }, kind: "win" as const },
      { at: { x: 1, y: 1 }, kind: "last" as const },
      { at: { x: 1, y: 1 }, kind: "danger" as const },
    ];
    const host = show(
      <GridBoard
        board={board}
        label="Test board"
        highlights={highlights}
        onCellTap={() => undefined}
        renderCell={(value) => <text class="mark">{value}</text>}
        cellLabel={(value, at) => `${value} at ${at.x},${at.y}`}
      />,
    );
    expect([...host.querySelectorAll(".mark")].map((n) => n.textContent)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
    expect(host.querySelector("svg")?.getAttribute("aria-label")).toBe("Test board");
    expect(host.querySelector('[data-testid="grid-board-hl-select-0-0"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="grid-board-hl-target-1-0"] circle')).not.toBeNull();
    expect(host.querySelector('[data-testid="grid-board-hl-source-0-1"] circle')).not.toBeNull();
    expect(host.querySelector('[data-testid="grid-board-hl-win-1-1"] rect')).not.toBeNull();
    expect(
      host.querySelector('[data-testid="grid-board-tap-1-0"]')?.getAttribute("aria-label"),
    ).toBe("b at 1,0");
    expect(isHighlighted(highlights, { x: 1, y: 1 }, "win")).toBe(true);
    expect(isHighlighted(highlights, { x: 0, y: 0 }, "win")).toBe(false);
  });

  it("uses a plain row and column label by default", () => {
    const host = show(<GridBoard board={createBoard(2, 2, 0)} onCellTap={() => undefined} />);
    expect(
      host.querySelector('[data-testid="grid-board-tap-1-0"]')?.getAttribute("aria-label"),
    ).toBe("Row 1, column 2");
  });
});

describe("Piece", () => {
  it("draws every shape in every tone with original seat colours", async () => {
    for (const shape of PIECE_SHAPES) {
      for (const tone of ["p1", "p2", "neutral"] as const) {
        const host = show(
          <svg role="img" aria-label="piece">
            <Piece shape={shape} tone={tone} />
          </svg>,
        );
        await settle();
        const node = host.querySelector(`.grid-piece--${shape}`);
        expect(node, `${shape}/${tone}`).not.toBeNull();
        expect(node?.getAttribute("class")).toContain(`grid-piece--${tone}`);
        current?.unmount();
        current = null;
      }
    }
    expect(PIECE_COLOURS.p1).not.toBe(PIECE_COLOURS.p2);
  });

  it("scales with the size prop", () => {
    const host = show(
      <svg role="img" aria-label="piece">
        <Piece shape="disc" tone="p1" size={0.5} />
        <Piece shape="hex" tone="p1" size={0.5} />
      </svg>,
    );
    expect(host.querySelector("circle")?.getAttribute("r")).toBe("25");
    expect(host.querySelector("polygon")?.getAttribute("transform")).toContain("scale(");
  });
});
