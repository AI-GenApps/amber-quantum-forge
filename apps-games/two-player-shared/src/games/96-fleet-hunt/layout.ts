import type { Point, Size } from "@web-games/two-player-core";
import {
  FLEET_LENGTHS,
  GRID,
  type Ship,
  shipCells,
} from "@web-games/two-player-core/games/96-fleet-hunt";
import { fill } from "../../i18n";
import { text } from "./messages";

const EDGE = 12;
const SIDE = 10;
const BANNER = 48;
const GAP = 6;
/** The side column never gets narrower than this; the grid gives way. */
const SIDE_MIN = 116;
/** Distance the dragged ship floats above the finger. */
export const LIFT = 26;
export const BUTTON = 52;

export interface FleetLayout {
  readonly trayTop?: number;
  readonly width: number;
  readonly height: number;
  /** Side of one grid cell. */
  readonly cell: number;
  readonly gridLeft: number;
  readonly gridTop: number;
  readonly gridSize: number;
  readonly bannerTop: number;
  readonly sideLeft: number;
  readonly sideWidth: number;
  /** Side of one cell in the small map. */
  readonly mini: number;
  /** Side of one cell in the dock. */
  readonly dockCell: number;
}

export const fleetLayout = ({ width, height }: Size): FleetLayout => {
  const byHeight = Math.floor((height - EDGE - BANNER - GAP * 2) / GRID);
  const byWidth = Math.floor((width - SIDE * 3 - SIDE_MIN) / GRID);
  const cell = Math.max(8, Math.min(byHeight, byWidth));
  const gridSize = cell * GRID;
  const content = BANNER + GAP + gridSize;
  const top = Math.max(0, (height - EDGE - content) / 2);
  const gridLeft = SIDE;
  const sideLeft = gridLeft + gridSize + SIDE;
  const sideWidth = Math.max(40, width - sideLeft - SIDE);
  return {
    width,
    height,
    cell,
    gridLeft,
    gridTop: top + BANNER + GAP,
    gridSize,
    bannerTop: top,
    sideLeft,
    sideWidth,
    mini: Math.max(4, Math.floor(sideWidth / GRID)),
    // As large as the side column and the two buttons under the dock allow.
    dockCell: Math.max(
      8,
      Math.min(
        26,
        Math.floor((sideWidth - 3 * 4) / FLEET_LENGTHS.length),
        Math.floor((gridSize - 118) / (FLEET_LENGTHS[0] ?? 4)),
      ),
    ),
  };
};

export function onlineFleetLayout({ width, height }: Size): FleetLayout {
  const below = height > width && height >= 420;
  const cell = Math.floor(
    Math.min(64, (height - (below ? 166 : 54)) / GRID, (width - (below ? 16 : 164)) / GRID),
  );
  const gridSize = cell * GRID;
  const gridLeft = (width - gridSize - (below ? 0 : 148)) / 2;
  const gridTop = (height - gridSize - (below ? 116 : 0)) / 2 + 16;
  const sideLeft = below ? gridLeft + 124 : gridLeft + gridSize + 12;
  const sideWidth = gridLeft + gridSize + (below ? 0 : 148) - sideLeft;
  return {
    width,
    height,
    gridSize,
    cell,
    gridLeft,
    gridTop,
    sideLeft,
    sideWidth,
    bannerTop: gridTop - 30,
    mini: below ? 12 : Math.min(17, Math.floor((gridSize - 94) / GRID)),
    dockCell: below ? 26 : Math.min(30, Math.floor((gridSize - 118) / 4)),
    ...(below ? { trayTop: gridTop + gridSize + 10 } : {}),
  };
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Name of a cell as the rules text says it: "Row C, column 4". */
export const cellName = (cell: number): string =>
  fill(text.cell, {
    row: String.fromCharCode(65 + Math.floor(cell / GRID)),
    column: (cell % GRID) + 1,
  });

/** The short name of a cell, for the aim label: "C4". */
export const cellShort = (cell: number): string =>
  `${String.fromCharCode(65 + Math.floor(cell / GRID))}${(cell % GRID) + 1}`;

/** The cell under a point on a grid of `cell`-sized cells at (left, top), or null outside it. */
export const cellAtPoint = (
  l: FleetLayout,
  p: Point,
  where: { left: number; top: number; cell: number } = {
    left: l.gridLeft,
    top: l.gridTop,
    cell: l.cell,
  },
): number | null => {
  const col = Math.floor((p.x - where.left) / where.cell);
  const row = Math.floor((p.y - where.top) / where.cell);
  return col >= 0 && row >= 0 && col < GRID && row < GRID ? row * GRID + col : null;
};

const _cellCentre = (l: FleetLayout, cell: number): Point => ({
  x: l.gridLeft + ((cell % GRID) + 0.5) * l.cell,
  y: l.gridTop + (Math.floor(cell / GRID) + 0.5) * l.cell,
});

const _shipBox = (ship: Ship, left: number, top: number, cell: number): Box => ({
  x: left + ship.col * cell,
  y: top + ship.row * cell,
  w: (ship.horizontal ? ship.length : 1) * cell,
  h: (ship.horizontal ? 1 : ship.length) * cell,
});

/** Where the dock keeps the ship of slot `slot`: four columns, each ship standing upright. */
export const dockBox = (l: FleetLayout, slot: number): Box => ({
  x: (l.trayTop === undefined ? l.sideLeft : l.gridLeft) + slot * (l.dockCell + 4),
  y: l.trayTop ?? l.gridTop,
  w: l.dockCell,
  h: (FLEET_LENGTHS[slot] ?? 0) * l.dockCell,
});

export const randomButtonBox = (l: FleetLayout): Box => ({
  x: l.sideLeft,
  y: l.trayTop ?? l.gridTop + (FLEET_LENGTHS[0] ?? 4) * l.dockCell + 14,
  w: l.sideWidth,
  h: 44,
});

export const primaryButtonBox = (l: FleetLayout): Box => ({
  x: l.sideLeft,
  y: l.trayTop === undefined ? l.gridTop + l.gridSize - BUTTON : l.trayTop + 52,
  w: l.sideWidth,
  h: BUTTON,
});

const inside = (box: Box, p: Point, pad = 0): boolean =>
  p.x >= box.x - pad &&
  p.x <= box.x + box.w + pad &&
  p.y >= box.y - pad &&
  p.y <= box.y + box.h + pad;

/** Which dock slot a point is over (the slot's ship, with a little room around it), or -1. */
export const dockSlotAt = (l: FleetLayout, p: Point): number => {
  for (let slot = 0; slot < FLEET_LENGTHS.length; slot += 1) {
    if (inside(dockBox(l, slot), p, 3)) return slot;
  }
  return -1;
};

const fitsGrid = (ship: Ship): boolean =>
  ship.row >= 0 &&
  ship.col >= 0 &&
  (ship.horizontal ? ship.col + ship.length : ship.col + 1) <= GRID &&
  (ship.horizontal ? ship.row + 1 : ship.row + ship.length) <= GRID;

/** True when the ship fits the grid and shares no cell with `others`. */
export const canRest = (ship: Ship, others: readonly Ship[]): boolean => {
  if (!fitsGrid(ship)) return false;
  const taken = new Set(others.flatMap(shipCells));
  return shipCells(ship).every((cell) => !taken.has(cell));
};
