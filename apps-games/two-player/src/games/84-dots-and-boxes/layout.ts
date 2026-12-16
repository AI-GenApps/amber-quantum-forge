import type { Point, Size } from "@web-games/two-player-core";

/**
 * The grid is 6 by 6 dots: 5 by 5 boxes and 60 lines, horizontals first (6 rows of 5, row-major),
 * then verticals (5 rows of 6, row-major). The render test checks these against the core.
 */
export const DOTS = 6;
export const BOXES = DOTS - 1;
export const BOX_COUNT = BOXES * BOXES;
export const HORIZONTALS = DOTS * BOXES;
export const LINE_COUNT = HORIZONTALS * 2;

const HEAD = 28;
const GAP = 6;
const EDGE = 16;
/** Room around the outer dots, so a finger can start just outside the grid. */
const PAD = 18;
/** How far from a line a finger still chooses it, in points. */
const REACH = 30;

/** A dot position in grid steps: column x, row y, from 0 to 5. */
export interface DotAt {
  readonly x: number;
  readonly y: number;
}

/** The two dots a line joins. */
export const lineDots = (line: number): readonly [DotAt, DotAt] => {
  if (line < HORIZONTALS) {
    const row = Math.floor(line / BOXES);
    const column = line % BOXES;
    return [
      { x: column, y: row },
      { x: column + 1, y: row },
    ];
  }
  const index = line - HORIZONTALS;
  const row = Math.floor(index / DOTS);
  const column = index % DOTS;
  return [
    { x: column, y: row },
    { x: column, y: row + 1 },
  ];
};

export const isHorizontal = (line: number): boolean => line < HORIZONTALS;

/** The four lines around a box: top, bottom, left, right. */
export const boxLines = (box: number): readonly [number, number, number, number] => {
  const row = Math.floor(box / BOXES);
  const column = box % BOXES;
  const horizontal = (dotRow: number, col: number): number => dotRow * BOXES + col;
  const vertical = (r: number, dotColumn: number): number => HORIZONTALS + r * DOTS + dotColumn;
  return [
    horizontal(row, column),
    horizontal(row + 1, column),
    vertical(row, column),
    vertical(row, column + 1),
  ];
};

/** Where the grid sits inside one seat region, in pixels of the seat's own upright frame. */
export interface DotsLayout {
  readonly width: number;
  readonly height: number;
  /** Distance between neighbouring dots. */
  readonly spacing: number;
  readonly left: number;
  readonly top: number;
  readonly statusTop: number;
  /** How far a finger may be from a line and still pick it. */
  readonly reach: number;
}

export const dotsLayout = ({ width, height }: Size): DotsLayout => {
  const spacing = Math.max(
    12,
    Math.floor(Math.min((width - PAD * 2) / BOXES, (height - EDGE - HEAD - GAP - PAD * 2) / BOXES)),
  );
  const content = HEAD + GAP + PAD * 2 + spacing * BOXES;
  const statusTop = Math.max(0, (height - EDGE - content) / 2);
  return {
    width,
    height,
    spacing,
    left: (width - spacing * BOXES) / 2,
    top: statusTop + HEAD + GAP + PAD,
    statusTop,
    reach: Math.min(REACH, spacing * 0.45),
  };
};

export const dotPoint = (layout: DotsLayout, dot: DotAt): Point => ({
  x: layout.left + dot.x * layout.spacing,
  y: layout.top + dot.y * layout.spacing,
});

export const lineEnds = (layout: DotsLayout, line: number): readonly [Point, Point] => {
  const [a, b] = lineDots(line);
  return [dotPoint(layout, a), dotPoint(layout, b)];
};

export const lineMid = (layout: DotsLayout, line: number): Point => {
  const [a, b] = lineEnds(layout, line);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
};

export const boxCentre = (layout: DotsLayout, box: number): Point => ({
  x: layout.left + ((box % BOXES) + 0.5) * layout.spacing,
  y: layout.top + (Math.floor(box / BOXES) + 0.5) * layout.spacing,
});

const distanceToSegment = (p: Point, a: Point, b: Point): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const along = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/**
 * The undrawn line nearest a finger within reach, or null. A drawn line, a finger further than
 * reach from every open line, and a finger off the grid all give null: that cancels the gesture.
 */
export const nearestLine = (
  layout: DotsLayout,
  point: Point,
  isOpen: (line: number) => boolean,
): number | null => {
  let best: number | null = null;
  let bestDistance = layout.reach;
  for (let line = 0; line < LINE_COUNT; line += 1) {
    if (!isOpen(line)) continue;
    const [a, b] = lineEnds(layout, line);
    const distance = distanceToSegment(point, a, b);
    if (distance <= bestDistance) {
      best = line;
      bestDistance = distance;
    }
  }
  return best;
};
