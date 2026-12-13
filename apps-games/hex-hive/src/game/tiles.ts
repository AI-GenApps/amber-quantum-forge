import type { HexEvent } from "@web-games/hex-hive-core";

/** A tile on the board as the UI draws it; `id` follows the tile across moves so it can slide. */
export interface TileView {
  readonly id: number;
  readonly cell: number;
  readonly tier: number;
  /** The cell the tile slid from in the last move, or null when it did not move. */
  readonly from: number | null;
  /** How the tile arrived in the last move. */
  readonly fresh: "spawn" | "merge" | null;
}

/** A tile that was swallowed by a merge: it slides to `to`, fades and is dropped. */
export interface GhostView {
  readonly id: number;
  readonly from: number;
  readonly to: number;
  readonly tier: number;
}

export type IdSource = () => number;

/** Plain tiles for a board with no animation (a new game, a resume, an undo). */
export const tilesOf = (cells: readonly number[], nextId: IdSource): TileView[] =>
  cells.flatMap((tier, cell) =>
    tier > 0 ? [{ id: nextId(), cell, tier, from: null, fresh: null } satisfies TileView] : [],
  );

/**
 * Applies the events of one move to the tiles: slid tiles keep their id, merged pairs become ghosts
 * plus one new tile, the spawn is a new tile. The result always agrees with the core's board
 * (checked in the tests against `state.cells`).
 */
export const advanceTiles = (
  previous: readonly TileView[],
  events: readonly HexEvent[],
  nextId: IdSource,
): { tiles: TileView[]; ghosts: GhostView[] } => {
  const byCell = new Map(previous.map((tile) => [tile.cell, tile]));
  const tiles: TileView[] = [];
  const ghosts: GhostView[] = [];
  const consumed = new Set<number>();
  for (const event of events) {
    if (event.type === "move") {
      const tile = byCell.get(event.from);
      if (!tile) continue;
      consumed.add(event.from);
      tiles.push({ ...tile, cell: event.to, from: event.from, fresh: null });
    } else if (event.type === "merge") {
      for (const source of event.from) {
        const tile = byCell.get(source);
        if (!tile) continue;
        consumed.add(source);
        ghosts.push({ id: tile.id, from: source, to: event.to, tier: tile.tier });
      }
      tiles.push({ id: nextId(), cell: event.to, tier: event.tier, from: null, fresh: "merge" });
    } else if (event.type === "spawn") {
      tiles.push({ id: nextId(), cell: event.cell, tier: event.tier, from: null, fresh: "spawn" });
    }
  }
  for (const tile of previous) {
    if (!consumed.has(tile.cell)) tiles.push({ ...tile, from: null, fresh: null });
  }
  return { tiles: tiles.sort((a, b) => a.id - b.id), ghosts };
};
