import { COLS, type DropFuseEvent, type FuseEvent, ROWS } from "@web-games/drop-fuse-core";
import { t } from "../strings";

/** What a tile is doing in a frame; it picks the CSS animation. */
export type TileMode = "rest" | "enter" | "join" | "pop" | "overflow";

export interface TileView {
  readonly id: number;
  readonly col: number;
  /** Row from the bottom; ROWS is the virtual row above the board (an overflowing tile). */
  readonly row: number;
  readonly tier: number;
  readonly mode: TileMode;
}

export type FxKind = "points" | "chain" | "milestone" | "win" | "over" | "burst";

export interface Fx {
  readonly kind: FxKind;
  readonly text: string;
  /** Cell the effect is attached to; board-wide effects have none. */
  readonly col: number | null;
  readonly row: number | null;
  readonly tier: number;
  /** Chain link (combo multiplier) of a fuse effect, 0 for the others. */
  readonly link: number;
}

export interface Frame {
  readonly tiles: readonly TileView[];
  /** How long the frame stays before the next one starts. */
  readonly holdMs: number;
  readonly fx: readonly Fx[];
}

export interface Timeline {
  readonly frames: readonly Frame[];
  /** The resting tiles after the last frame, ready to start the next timeline from. */
  readonly rest: readonly TileView[];
  readonly nextId: number;
}

export const HOLD = { drop: 150, join: 110, pop: 150, fall: 130, overflow: 420 } as const;

export const restingTiles = (
  cols: readonly (readonly number[])[],
  firstId: number,
): { tiles: TileView[]; nextId: number } => {
  const tiles: TileView[] = [];
  let id = firstId;
  cols.forEach((column, col) => {
    column.forEach((tier, row) => {
      tiles.push({ id, col, row, tier, mode: "rest" });
      id += 1;
    });
  });
  return { tiles, nextId: id };
};

const at = (tiles: readonly TileView[], col: number, row: number): TileView | undefined =>
  tiles.find((tile) => tile.col === col && tile.row === row);

const settle = (tiles: readonly TileView[]): TileView[] =>
  tiles.map((tile) => (tile.mode === "rest" ? tile : { ...tile, mode: "rest" }));

interface Builder {
  tiles: TileView[];
  nextId: number;
  frames: Frame[];
}

const push = (b: Builder, holdMs: number, fx: readonly Fx[] = []): void => {
  b.frames.push({ tiles: b.tiles, holdMs, fx });
};

const addFx = (b: Builder, fx: readonly Fx[]): void => {
  const last = b.frames[b.frames.length - 1];
  if (last === undefined) push(b, 0, fx);
  else b.frames[b.frames.length - 1] = { ...last, fx: [...last.fx, ...fx] };
};

const fuseGroup = (b: Builder, fuses: readonly FuseEvent[]): void => {
  // Phase 1: the other tiles of each group slide into the anchor.
  const leaving = new Set<number>();
  b.tiles = b.tiles.map((tile) => {
    for (const fuse of fuses) {
      const inGroup = fuse.cells.some((cell) => cell.col === tile.col && cell.row === tile.row);
      if (!inGroup) continue;
      if (tile.col === fuse.at.col && tile.row === fuse.at.row) return { ...tile, mode: "rest" };
      leaving.add(tile.id);
      return { ...tile, col: fuse.at.col, row: fuse.at.row, mode: "join" };
    }
    return tile.mode === "rest" ? tile : { ...tile, mode: "rest" };
  });
  push(b, HOLD.join);
  // Phase 2: they vanish and the anchor becomes the next tier.
  b.tiles = b.tiles
    .filter((tile) => !leaving.has(tile.id))
    .map((tile) => {
      const fuse = fuses.find((f) => f.at.col === tile.col && f.at.row === tile.row);
      return fuse ? { ...tile, tier: fuse.toTier, mode: "pop" as const } : tile;
    });
  const fx: Fx[] = fuses.flatMap((fuse) => {
    const label = fuse.multiplier > 1 ? `+${fuse.points}  x${fuse.multiplier}` : `+${fuse.points}`;
    return [
      {
        kind: "burst" as const,
        text: "",
        col: fuse.at.col,
        row: fuse.at.row,
        tier: fuse.toTier,
        link: fuse.link,
      },
      {
        kind: "points" as const,
        text: label,
        col: fuse.at.col,
        row: fuse.at.row,
        tier: fuse.toTier,
        link: fuse.link,
      },
    ];
  });
  push(b, HOLD.pop, fx);
};

/**
 * Turns the events of one move into the frames the board plays: the tile drops, each chain link
 * slides its group together and pops the new tile, then gravity settles. `before` are the resting
 * tiles of the board before the move. The last frame always equals the board after the move.
 */
export const buildTimeline = (
  before: readonly TileView[],
  firstId: number,
  events: readonly DropFuseEvent[],
): Timeline => {
  const b: Builder = { tiles: settle(before), nextId: firstId, frames: [] };
  for (let i = 0; i < events.length; i += 1) {
    const event = events[i] as DropFuseEvent;
    switch (event.type) {
      case "drop": {
        const tile: TileView = {
          id: b.nextId,
          col: event.column,
          row: event.row,
          tier: event.tier,
          mode: "enter",
        };
        b.nextId += 1;
        b.tiles = [...settle(b.tiles), tile];
        push(b, HOLD.drop);
        break;
      }
      case "fuse": {
        const group: FuseEvent[] = [event];
        while (events[i + 1]?.type === "fuse" && (events[i + 1] as FuseEvent).link === event.link) {
          group.push(events[i + 1] as FuseEvent);
          i += 1;
        }
        fuseGroup(b, group);
        break;
      }
      case "settle": {
        if (event.falls.length === 0) break;
        const moved = event.falls.map((fall) => ({ fall, tile: at(b.tiles, fall.col, fall.from) }));
        b.tiles = b.tiles.map((tile) => {
          const hit = moved.find((m) => m.tile?.id === tile.id);
          return hit
            ? { ...tile, row: hit.fall.to, mode: "rest" }
            : (settle([tile])[0] as TileView);
        });
        push(b, HOLD.fall);
        break;
      }
      case "chain":
        addFx(b, [
          {
            kind: "chain",
            text: t("fx.chain", { n: event.links }),
            col: null,
            row: null,
            tier: 0,
            link: 0,
          },
        ]);
        break;
      case "milestone":
        addFx(b, [
          { kind: "milestone", text: "", col: null, row: null, tier: event.tier, link: 0 },
        ]);
        break;
      case "overflow": {
        b.tiles = b.tiles.map((tile) =>
          tile.col === event.column && tile.row >= ROWS ? { ...tile, mode: "overflow" } : tile,
        );
        push(b, HOLD.overflow, [
          {
            kind: "over",
            text: t("fx.overflow"),
            col: event.column,
            row: ROWS - 1,
            tier: event.tier,
            link: 0,
          },
        ]);
        b.tiles = b.tiles.filter((tile) => !(tile.col === event.column && tile.row >= ROWS));
        break;
      }
      case "win":
        addFx(b, [{ kind: "win", text: "", col: null, row: null, tier: 0, link: 0 }]);
        break;
      case "gameOver":
        break;
    }
  }
  if (b.frames.length === 0) push(b, 0);
  const rest = settle(b.tiles);
  b.frames.push({ tiles: rest, holdMs: 0, fx: [] });
  return { frames: b.frames, rest, nextId: b.nextId };
};

export const isBoardColumn = (column: number): boolean =>
  Number.isInteger(column) && column >= 0 && column < COLS;
