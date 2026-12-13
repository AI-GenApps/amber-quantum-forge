import { cellCenter } from "@web-games/hex-hive-core";

const ROOT3 = Math.sqrt(3);
/** The board spans 8 units across (the hexagons have circumradius 1) and 5 hexagon heights down. */
export const BOARD_WIDTH_UNITS = 8;
export const BOARD_HEIGHT_UNITS = 5 * ROOT3;
/** width / height of the board box. */
export const BOARD_ASPECT = BOARD_WIDTH_UNITS / BOARD_HEIGHT_UNITS;

/** Tile box as a share of the board box. */
export const TILE_WIDTH_PCT = (2 / BOARD_WIDTH_UNITS) * 100;
export const TILE_HEIGHT_PCT = (ROOT3 / BOARD_HEIGHT_UNITS) * 100;

/** Top-left corner of a cell's tile box, in percent of the board box. */
export const cellBox = (cell: number): { left: number; top: number } => {
  const { x, y } = cellCenter(cell);
  return {
    left: ((x + BOARD_WIDTH_UNITS / 2) / BOARD_WIDTH_UNITS) * 100 - TILE_WIDTH_PCT / 2,
    top: ((y + BOARD_HEIGHT_UNITS / 2) / BOARD_HEIGHT_UNITS) * 100 - TILE_HEIGHT_PCT / 2,
  };
};

/**
 * `translate()` that puts a tile drawn at `to` visually on `from`. Percentages refer to the tile's
 * own box (2 units wide, one hexagon height tall), so the offset is in those units.
 */
export const offsetBetween = (from: number, to: number): string => {
  const a = cellCenter(from);
  const b = cellCenter(to);
  return `translate(${((a.x - b.x) / 2) * 100}%, ${((a.y - b.y) / ROOT3) * 100}%)`;
};

/** Points of a flat-topped hexagon of circumradius 1 centred on the origin. */
export const HEX_POINTS = [
  [1, 0],
  [0.5, ROOT3 / 2],
  [-0.5, ROOT3 / 2],
  [-1, 0],
  [-0.5, -ROOT3 / 2],
  [0.5, -ROOT3 / 2],
]
  .map(([x, y]) => `${x},${y}`)
  .join(" ");

export const scaledHexPoints = (scale: number, cx = 0, cy = 0): string =>
  HEX_POINTS.split(" ")
    .map((pair) => {
      const [x = 0, y = 0] = pair.split(",").map(Number);
      return `${(cx + x * scale).toFixed(3)},${(cy + y * scale).toFixed(3)}`;
    })
    .join(" ");
