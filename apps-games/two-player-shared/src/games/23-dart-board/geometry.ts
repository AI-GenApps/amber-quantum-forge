/** The seat's picture is 390 by 410 points; the board is drawn at a fixed scale inside it. */
export const VIEW_W = 390;
export const VIEW_H = 410;
/** Picture points per board unit: the board (radius 40 units) is 140 points across its radius. */
export const SCALE = 3.5;
/** Where the middle of the board sits in the picture. */
export const BOARD_X = VIEW_W / 2;
export const BOARD_Y = 176;
/** The band at the bottom: scores, pips and the status line. */
export const BAND_Y = 350;

export interface Box {
  readonly width: number;
  readonly height: number;
}

export interface Origin {
  readonly x: number;
  readonly y: number;
}

/** A board point (units from the middle of the board) as a picture point. */
export const toPicture = (point: { readonly x: number; readonly y: number }): Origin => ({
  x: BOARD_X + point.x * SCALE,
  y: BOARD_Y + point.y * SCALE,
});

/**
 * Where the svg's top left sits in the seat's face (the frame the shell reports touches in). Layout
 * offsets ignore the half-turn of the top seat, so this holds for both seats.
 */
export const originOf = (svg: SVGSVGElement | null): Origin => {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = svg?.parentElement ?? null;
  while (node && !node.classList.contains("duo-face")) {
    x += node.offsetLeft ?? 0;
    y += node.offsetTop ?? 0;
    node = node.offsetParent as HTMLElement | null;
  }
  // The stylesheet moves the picture down to leave room for the scores.
  if (svg) y += Number.parseFloat(getComputedStyle(svg).top) || 0;
  return { x, y };
};

/** The size the picture is drawn at: the svg's own box when it has one, else the seat's size. */
export const boxOf = (svg: SVGSVGElement | null, fallback: Box): Box =>
  svg && svg.clientWidth > 0 && svg.clientHeight > 0
    ? { width: svg.clientWidth, height: svg.clientHeight }
    : fallback;

/** Where a picture point lands in the seat's frame, in pixels (for sparks and sounds). */
export const seatPointOf = (box: Box, point: Origin, origin: Origin = { x: 0, y: 0 }): Origin => {
  const scale = Math.max(0.01, Math.min(box.width / VIEW_W, box.height / VIEW_H));
  const left = (box.width - VIEW_W * scale) / 2;
  const top = (box.height - VIEW_H * scale) / 2;
  return { x: origin.x + left + point.x * scale, y: origin.y + top + point.y * scale };
};

/** The finger offset the core wants: pixels moved since the press, in the seat's own frame. */
export const dragOffset = (from: Origin, to: Origin): { dx: number; dy: number } => ({
  dx: to.x - from.x,
  dy: to.y - from.y,
});
