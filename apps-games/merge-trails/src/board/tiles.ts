import { isTier, KEY, type TrailEvent } from "@web-games/merge-trails-core";

/** How a tile enters the board; drives its animation. */
export type Phase = "idle" | "spawn" | "merge" | "ghost";

export interface Tile {
  /** Stable while a tile slides, so the browser animates it from cell to cell. */
  readonly id: number;
  readonly cell: number;
  /** 1..12, or 13 for the key tile. */
  readonly tier: number;
  readonly phase: Phase;
}

export type Effect =
  | { readonly id: number; readonly cell: number; readonly kind: "merge"; readonly tier: number }
  | { readonly id: number; readonly cell: number; readonly kind: "ice" | "lock" };

type WithoutId<T> = T extends { id: number } ? Omit<T, "id"> : never;

export interface TileCounter {
  next(): number;
}

export const createCounter = (): TileCounter => {
  let value = 0;
  return { next: () => (value += 1) };
};

/** One idle tile per tier or key cell. No animation: used for a new game, undo and resume. */
export const tilesFromCells = (cells: readonly number[], counter: TileCounter): Tile[] =>
  cells.flatMap((tier, cell) =>
    isTier(tier) || tier === KEY
      ? [{ id: counter.next(), cell, tier, phase: "idle" as const }]
      : [],
  );

const matches = (tiles: readonly Tile[], cells: readonly number[]): boolean => {
  const live = tiles.filter((tile) => tile.phase !== "ghost");
  const seen = new Set<number>();
  for (const tile of live) {
    if (cells[tile.cell] !== tile.tier || seen.has(tile.cell)) return false;
    seen.add(tile.cell);
  }
  return cells.every((cell, i) => !(isTier(cell) || cell === KEY) || seen.has(i));
};

export interface Advance {
  readonly tiles: Tile[];
  readonly effects: WithoutId<Effect>[];
  /** True when the events did not explain the new cells and the tiles were rebuilt. */
  readonly rebuilt: boolean;
}

/**
 * The tiles after one move, built from the move's events so each tile keeps its identity while
 * it slides. Merged tiles leave a ghost that slides into the merge cell and fades. When the
 * result does not match `cells` (it never should) the tiles are rebuilt without animation.
 */
export const advanceTiles = (
  previous: readonly Tile[],
  events: readonly TrailEvent[],
  cells: readonly number[],
  counter: TileCounter,
  animate: boolean,
): Advance => {
  const byCell = new Map<number, Tile>();
  for (const tile of previous) if (tile.phase !== "ghost") byCell.set(tile.cell, tile);
  const used = new Set<number>();
  const next: Tile[] = [];
  const ghosts: Tile[] = [];
  const effects: Advance["effects"] = [];
  for (const event of events) {
    if (event.type === "slide") {
      const tile = byCell.get(event.from);
      if (tile) next.push({ ...tile, cell: event.to, phase: "idle" });
      used.add(event.from);
    } else if (event.type === "merge") {
      for (const from of event.from) {
        const tile = byCell.get(from);
        if (tile) ghosts.push({ ...tile, cell: event.cell, phase: "ghost" });
        used.add(from);
      }
      next.push({ id: counter.next(), cell: event.cell, tier: event.tier, phase: "merge" });
      effects.push({ cell: event.cell, kind: "merge", tier: event.tier });
    } else if (event.type === "lockOpen") {
      const key = byCell.get(event.keyFrom);
      if (key) ghosts.push({ ...key, cell: event.cell, phase: "ghost" });
      used.add(event.keyFrom);
      effects.push({ cell: event.cell, kind: "lock" });
    } else if (event.type === "iceBreak") {
      effects.push({ cell: event.cell, kind: "ice" });
    } else if (event.type === "spawn") {
      next.push({ id: counter.next(), cell: event.cell, tier: event.tier, phase: "spawn" });
    }
  }
  for (const tile of previous) {
    if (tile.phase !== "ghost" && !used.has(tile.cell)) next.push({ ...tile, phase: "idle" });
  }
  if (!matches(next, cells))
    return { tiles: tilesFromCells(cells, counter), effects: [], rebuilt: true };
  if (!animate) {
    return {
      tiles: next.map((tile) => ({ ...tile, phase: "idle" as const })),
      effects: [],
      rebuilt: false,
    };
  }
  return { tiles: [...next, ...ghosts], effects, rebuilt: false };
};
