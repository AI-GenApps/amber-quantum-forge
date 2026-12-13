import {
  EMPTY,
  ICE,
  isObstacle,
  isTier,
  KEY,
  LOCK,
  MAX_TIER,
  mergePoints,
  type TrailEvent,
} from "./types";

/** The cells of every line of the board, ordered from the edge the tiles slide towards. */
export const linesFor = (size: number, direction: number): number[][] => {
  const lines: number[][] = [];
  for (let a = 0; a < size; a += 1) {
    const line: number[] = [];
    for (let b = 0; b < size; b += 1) {
      // `b` walks from the leading edge to the back of the line.
      if (direction === 3) line.push(a * size + b);
      else if (direction === 1) line.push(a * size + (size - 1 - b));
      else if (direction === 0) line.push(b * size + a);
      else line.push((size - 1 - b) * size + a);
    }
    lines.push(line);
  }
  return lines;
};

export interface SlideResult {
  readonly cells: number[];
  readonly events: TrailEvent[];
  readonly points: number;
  /** Cells where two tiles merged this move. */
  readonly mergeCells: number[];
  /** Lock cells whose key arrived this move. */
  readonly openedLocks: number[];
}

interface Entry {
  tile: number;
  from: number[];
  fresh: boolean;
}

/**
 * Slides every tile towards the edge of `direction`. Obstacles (stone, ice, lock) cut a line into
 * segments that slide on their own, so tiles never cross them. Equal tier tiles merge once per
 * move into the next tier; key tiles never merge. A key tile that ends at the front of a segment
 * with a lock right in front of it is used up and the lock opens (at the end of the move, see
 * `finishMove`).
 */
export const slide = (cells: readonly number[], size: number, direction: number): SlideResult => {
  const next = cells.slice();
  const events: TrailEvent[] = [];
  const mergeCells: number[] = [];
  const openedLocks: number[] = [];
  let points = 0;

  for (const line of linesFor(size, direction)) {
    let at = 0;
    while (at < line.length) {
      if (isObstacle(cells[line[at] as number] as number)) {
        at += 1;
        continue;
      }
      let end = at;
      while (end < line.length && !isObstacle(cells[line[end] as number] as number)) end += 1;
      const segment = line.slice(at, end);
      const out: Entry[] = [];
      for (const index of segment) {
        const tile = cells[index] as number;
        if (tile === EMPTY) continue;
        const top = out[out.length - 1];
        if (top && !top.fresh && isTier(tile) && top.tile === tile && tile < MAX_TIER) {
          top.tile += 1;
          top.fresh = true;
          top.from.push(index);
        } else {
          out.push({ tile, from: [index], fresh: false });
        }
      }
      const lockIndex = at > 0 ? (line[at - 1] as number) : -1;
      const front = out[0];
      if (front && front.tile === KEY && lockIndex >= 0 && cells[lockIndex] === LOCK) {
        // The key is used up; the tiles behind it stay where they are this move.
        openedLocks.push(lockIndex);
        events.push({ type: "lockOpen", cell: lockIndex, keyFrom: front.from[0] as number });
        front.tile = EMPTY;
      }
      segment.forEach((index, i) => {
        const entry = out[i];
        next[index] = entry ? entry.tile : EMPTY;
        if (!entry || entry.tile === EMPTY) return;
        if (entry.fresh) {
          const earned = mergePoints(entry.tile);
          points += earned;
          mergeCells.push(index);
          events.push({
            type: "merge",
            cell: index,
            tier: entry.tile,
            points: earned,
            from: entry.from,
          });
        } else if (entry.from[0] !== index) {
          events.push({
            type: "slide",
            from: entry.from[0] as number,
            to: index,
            tier: entry.tile,
          });
        }
      });
      at = end;
    }
  }
  return { cells: next, events, points, mergeCells, openedLocks };
};

export const sameCells = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((value, i) => value === b[i]);

/** True when swiping `direction` would change the board. */
export const canSlide = (cells: readonly number[], size: number, direction: number): boolean =>
  !sameCells(slide(cells, size, direction).cells, cells);

const neighbours = (index: number, size: number): number[] => {
  const row = Math.floor(index / size);
  const col = index % size;
  const out: number[] = [];
  if (row > 0) out.push(index - size);
  if (col < size - 1) out.push(index + 1);
  if (row < size - 1) out.push(index + size);
  if (col > 0) out.push(index - 1);
  return out;
};

export interface FinishResult {
  readonly cells: number[];
  readonly events: TrailEvent[];
  readonly points: number;
}

/**
 * The end of a move, after every line slid: locks whose key arrived open, and every ice cell next
 * to a merge melts. Both happen at the end, so ice and locks block for the whole move.
 */
export const finishMove = (
  slid: SlideResult,
  size: number,
  icePoints: number,
  lockPoints: number,
): FinishResult => {
  const cells = slid.cells.slice();
  const events: TrailEvent[] = [];
  let points = slid.points;
  for (const lock of slid.openedLocks) {
    cells[lock] = EMPTY;
    points += lockPoints;
  }
  const melted = new Set<number>();
  for (const merged of slid.mergeCells) {
    for (const near of neighbours(merged, size)) {
      if (cells[near] === ICE) melted.add(near);
    }
  }
  for (const cell of Array.from(melted).sort((a, b) => a - b)) {
    cells[cell] = EMPTY;
    points += icePoints;
    events.push({ type: "iceBreak", cell });
  }
  return { cells, events, points };
};
