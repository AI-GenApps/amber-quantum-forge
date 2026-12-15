import type { Course, SideCourse, TopCourse } from "@web-games/two-player-core/games/8-putt-shot";

/** A point in the seat's picture, or in course units: x right, y down. */
export interface Pt {
  readonly x: number;
  readonly y: number;
}

export interface Box {
  readonly width: number;
  readonly height: number;
}

/** The seat's picture is 390 by 380 points; the course is drawn at a fixed scale inside it. */
export const VIEW_W = 390;
export const VIEW_H = 380;
/** The band at the top of the picture that the hud uses. */
export const HUD_H = 52;
/** Where the status line and the power bar sit at the bottom. */
export const BAR_Y = 346;
export const STATUS_Y = 372;
/** Picture y of the top of a side-on course (80 units high) and of a top-down one (160 high). */
const SIDE_TOP = 84;
const TOP_TOP = 56;
/** Picture points per unit of a top-down course. */
const TOP_SCALE = 1.75;
/** The ball's radius in course units (the core's own value; the core keeps it private). */
export const BALL_UNITS = 1.8;
/** The ball is drawn at least this big (picture points) so it stays easy to see. */
export const BALL_MIN_R = 4.4;
/** A press this near the ball (seat pixels) grabs it. */
export const GRAB_RADIUS = 44;

/** Where course units land in the picture. */
export interface Place {
  /** Picture points per course unit. */
  readonly scale: number;
  at(x: number, y: number): Pt;
}

export const sidePlace = (course: Pick<SideCourse, "width">): Place => {
  const scale = VIEW_W / course.width;
  return { scale, at: (x, y) => ({ x: x * scale, y: SIDE_TOP + y * scale }) };
};

export const topPlace = (course: Pick<TopCourse, "width">): Place => {
  const left = (VIEW_W - course.width * TOP_SCALE) / 2;
  return {
    scale: TOP_SCALE,
    at: (x, y) => ({ x: left + x * TOP_SCALE, y: TOP_TOP + y * TOP_SCALE }),
  };
};

export const placeOf = (course: Course): Place =>
  course.plane === "side" ? sidePlace(course) : topPlace(course);

export const ballRadius = (place: Place, units: number): number =>
  Math.max(BALL_MIN_R, units * place.scale);

/** Pixels in the seat per picture point, for a seat of this size (the picture is fitted, "meet"). */
export const fitScale = (box: Box): number =>
  Math.max(0.01, Math.min(box.width / VIEW_W, box.height / VIEW_H));

/**
 * Where the svg's top left sits in the seat's face (the frame the shell reports touches in).
 * Layout offsets ignore the half-turn of the top seat, so this holds for both seats.
 */
export const originOf = (svg: SVGSVGElement | null): Pt => {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = svg?.parentElement ?? null;
  while (node && !node.classList.contains("duo-face")) {
    x += node.offsetLeft ?? 0;
    y += node.offsetTop ?? 0;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
};

/** The size the picture is drawn at: the svg's own box when it has one, else the seat's size. */
export const boxOf = (svg: SVGSVGElement | null, fallback: Box): Box =>
  svg && svg.clientWidth > 0 && svg.clientHeight > 0
    ? { width: svg.clientWidth, height: svg.clientHeight }
    : fallback;

/** The mapping between the picture and the seat's pixels, read when a touch or an effect needs it. */
export interface Frame {
  readonly scale: number;
  /** Seat pixel of a picture point. */
  toSeat(point: Pt): Pt;
  /** Picture point of a seat pixel. */
  toPicture(point: Pt): Pt;
}

export const frameOf = (svg: SVGSVGElement | null, size: Box): Frame => {
  const box = boxOf(svg, size);
  const origin = originOf(svg);
  const scale = fitScale(box);
  const left = origin.x + (box.width - VIEW_W * scale) / 2;
  const top = origin.y + (box.height - VIEW_H * scale) / 2;
  return {
    scale,
    toSeat: (p) => ({ x: left + p.x * scale, y: top + p.y * scale }),
    toPicture: (p) => ({ x: (p.x - left) / scale, y: (p.y - top) / scale }),
  };
};

export const distance = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
