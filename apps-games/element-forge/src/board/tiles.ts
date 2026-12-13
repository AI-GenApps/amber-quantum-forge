import { CATALYST, EMPTY, type ForgeEvent } from "@web-games/element-forge-core";

/** What a tile does when it first shows up: pops in, or is forged by a merge or a catalyst. */
export type Entrance = "none" | "spawn" | "merge" | "catalyst-merge" | "restore";

/** One tile on screen. `id` is stable while the tile slides, so the DOM element can animate. */
export interface TileView {
  readonly id: number;
  /** Cell index 0..15, row-major. */
  readonly cell: number;
  /** Core cell value: 1..12 a material (tier + 1), 13 the catalyst. */
  readonly value: number;
  readonly entrance: Entrance;
  /** True for a tile that slid into a merge: it is drawn sliding in, then hidden. */
  readonly absorbed: boolean;
}

export interface BoardModel {
  readonly tiles: readonly TileView[];
  readonly nextId: number;
}

/** A model for a board that just appeared (a resumed or undone game): every tile is new, quietly. */
export const modelFromBoard = (
  board: readonly number[],
  nextId = 1,
  entrance: Entrance = "none",
): BoardModel => {
  const tiles: TileView[] = [];
  let id = nextId;
  board.forEach((value, cell) => {
    if (value !== EMPTY) tiles.push({ id: id++, cell, value, entrance, absorbed: false });
  });
  return { tiles, nextId: id };
};

/**
 * Follows the tiles through one move using its events: tiles keep their id while they slide, the
 * two tiles of a merge slide in and are marked absorbed, and the forged and spawned tiles are new.
 */
export const advanceModel = (prev: BoardModel, events: readonly ForgeEvent[]): BoardModel => {
  const legs = new Map<number, number>();
  const mergeCells = new Set<number>();
  const created: TileView[] = [];
  let nextId = prev.nextId;

  for (const event of events) {
    if (event.type === "slide") {
      for (const leg of event.travel) legs.set(leg.from, leg.to);
    } else if (event.type === "merge") {
      mergeCells.add(event.at);
      created.push({
        id: nextId++,
        cell: event.at,
        value: event.tier + 1,
        entrance: event.catalyst ? "catalyst-merge" : "merge",
        absorbed: false,
      });
    } else if (event.type === "spawn") {
      created.push({
        id: nextId++,
        cell: event.at,
        value: event.tier + 1,
        entrance: "spawn",
        absorbed: false,
      });
    } else if (event.type === "catalyst") {
      created.push({
        id: nextId++,
        cell: event.at,
        value: CATALYST,
        entrance: "spawn",
        absorbed: false,
      });
    }
  }

  const kept: TileView[] = [];
  for (const tile of prev.tiles) {
    if (tile.absorbed) continue;
    const cell = legs.get(tile.cell) ?? tile.cell;
    kept.push({ ...tile, cell, entrance: "none", absorbed: mergeCells.has(cell) });
  }
  return { tiles: [...kept, ...created], nextId };
};

/** The board a model shows: absorbed tiles are left out. */
export const boardOfModel = (model: BoardModel, size: number): number[] => {
  const board = new Array<number>(size).fill(EMPTY);
  for (const tile of model.tiles) if (!tile.absorbed) board[tile.cell] = tile.value;
  return board;
};
