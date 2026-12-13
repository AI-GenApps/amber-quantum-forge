import { describe, expect, it } from "vitest";
import {
  BOARD_RADIUS,
  CELL_COUNT,
  CELLS,
  cellCenter,
  cellIndex,
  DIRECTION_NAMES,
  DIRECTION_VECTORS,
  DIRECTIONS,
  isDirection,
  LINES,
  neighbor,
  rotateCell,
} from "../src/index";

describe("honeycomb geometry", () => {
  it("is a hexagon of radius 2 with 19 cells in axial coordinates", () => {
    expect(BOARD_RADIUS).toBe(2);
    expect(CELL_COUNT).toBe(19);
    expect(CELLS).toHaveLength(19);
    for (const { q, r } of CELLS) {
      expect(Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))).toBeLessThanOrEqual(2);
    }
    expect(new Set(CELLS.map((c) => `${c.q},${c.r}`)).size).toBe(19);
    expect(CELLS[0]).toEqual({ q: 0, r: -2 });
    expect(CELLS[18]).toEqual({ q: 0, r: 2 });
  });

  it("looks cells up by coordinates and rejects the outside", () => {
    expect(cellIndex(0, 0)).toBe(9);
    expect(cellIndex(2, 1)).toBe(-1);
    expect(cellIndex(-3, 0)).toBe(-1);
    for (const [index, cell] of CELLS.entries()) expect(cellIndex(cell.q, cell.r)).toBe(index);
  });

  it("has six named directions, clockwise from the upper right", () => {
    expect(DIRECTIONS).toEqual([0, 1, 2, 3, 4, 5]);
    expect(DIRECTION_NAMES).toEqual(["NE", "SE", "S", "SW", "NW", "N"]);
    expect(DIRECTION_VECTORS).toHaveLength(6);
    for (const direction of DIRECTIONS) {
      const opposite = DIRECTION_VECTORS[(direction + 3) % 6];
      const own = DIRECTION_VECTORS[direction];
      expect((own?.q ?? 0) + (opposite?.q ?? 0)).toBe(0);
      expect((own?.r ?? 0) + (opposite?.r ?? 0)).toBe(0);
    }
    expect([
      isDirection(0),
      isDirection(5),
      isDirection(6),
      isDirection(-1),
      isDirection(1.5),
    ]).toEqual([true, true, false, false, false]);
    expect(isDirection("1")).toBe(false);
  });

  it("points the directions where their names say (screen y grows downward)", () => {
    const centre = cellCenter(cellIndex(0, 0));
    expect(centre).toEqual({ x: 0, y: 0 });
    const where = (direction: 0 | 1 | 2 | 3 | 4 | 5) => {
      const c = cellCenter(neighbor(cellIndex(0, 0), direction));
      return { right: c.x > 1e-9, left: c.x < -1e-9, up: c.y < -1e-9, down: c.y > 1e-9 };
    };
    expect(where(0)).toMatchObject({ right: true, up: true });
    expect(where(1)).toMatchObject({ right: true, down: true });
    expect(where(2)).toMatchObject({ left: false, right: false, down: true });
    expect(where(3)).toMatchObject({ left: true, down: true });
    expect(where(4)).toMatchObject({ left: true, up: true });
    expect(where(5)).toMatchObject({ left: false, right: false, up: true });
  });

  it("finds neighbours and the edge", () => {
    expect(neighbor(cellIndex(0, 0), 5)).toBe(cellIndex(0, -1));
    expect(neighbor(cellIndex(0, 0), 0)).toBe(cellIndex(1, -1));
    expect(neighbor(cellIndex(0, -2), 5)).toBe(-1);
    expect(neighbor(cellIndex(2, 0), 1)).toBe(-1);
    expect(neighbor(99, 0)).toBe(-1);
    expect(neighbor(0, 9 as never)).toBe(-1);
    // The centre has six neighbours, a corner three.
    expect(DIRECTIONS.filter((d) => neighbor(cellIndex(0, 0), d) !== -1)).toHaveLength(6);
    expect(DIRECTIONS.filter((d) => neighbor(cellIndex(2, 0), d) !== -1)).toHaveLength(3);
  });

  it("splits the board into five lines per direction of length 3, 4, 5, 4, 3", () => {
    for (const direction of DIRECTIONS) {
      const lines = LINES[direction] ?? [];
      expect(lines.map((line) => line.length).sort()).toEqual([3, 3, 4, 4, 5]);
      expect(lines.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: 19 }, (_, i) => i));
      for (const line of lines) {
        expect(neighbor(line[0] as number, direction)).toBe(-1);
        line.slice(1).forEach((cell, k) => {
          expect(neighbor(cell, direction)).toBe(line[k]);
        });
      }
    }
  });

  it("rotates a cell around the centre in sixty-degree steps", () => {
    const centre = cellIndex(0, 0);
    expect(rotateCell(centre, 3)).toBe(centre);
    for (const [index] of CELLS.entries()) {
      expect(rotateCell(index, 0)).toBe(index);
      expect(rotateCell(index, 6)).toBe(index);
      expect(rotateCell(rotateCell(index, 1), 5)).toBe(index);
      expect(rotateCell(index, -1)).toBe(rotateCell(index, 5));
      expect(rotateCell(index, 1)).toBeGreaterThanOrEqual(0);
    }
    // A step clockwise turns the direction d into d + 1.
    for (const direction of DIRECTIONS) {
      expect(rotateCell(neighbor(centre, direction), 1)).toBe(
        neighbor(centre, ((direction + 1) % 6) as 0),
      );
    }
    expect(rotateCell(99, 1)).toBe(-1);
  });

  it("gives every cell a distinct centre", () => {
    expect(
      new Set(CELLS.map((_, i) => `${cellCenter(i).x.toFixed(3)},${cellCenter(i).y.toFixed(3)}`))
        .size,
    ).toBe(19);
    expect(cellCenter(99)).toEqual({ x: 0, y: 0 });
  });
});
