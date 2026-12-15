import {
  type CupView,
  TABLE_HOP,
  type Toss,
  type TossKind,
} from "@web-games/two-player-core/games/11-cup-toss";

/** Table units: the table is 100 wide, the thrower stands at y = 160, the cups are at y 34 to 62. */
export const TABLE_W = 100;
/** The far end of the drawn table (a ball never lands past y = 25). */
export const TABLE_TOP = 14;
export const TABLE_NEAR = 162;
/** Where the ball waits, in table units. */
export const BALL_REST = { x: 50, y: 150 } as const;
/** Steps a ball takes to arrive at its landing mark. */
export const ARRIVE_TICKS = 30;
/** The swipe may start in the lower share of the seat's half. */
export const START_SHARE = 0.4;

export interface TableLayout {
  /** Pixels per table unit. */
  readonly scale: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly stripHeight: number;
}

/** Puts the table in a seat region: a thin strip on top for the rival's cups, the table under it, a line for the label. */
export const tableLayout = (size: { width: number; height: number }): TableLayout => {
  const stripHeight = 40;
  const labelHeight = 30;
  const free = Math.max(120, size.height - stripHeight - labelHeight);
  const scale = Math.max(1, Math.min((size.width - 24) / TABLE_W, free / (TABLE_NEAR - TABLE_TOP)));
  const width = TABLE_W * scale;
  const height = (TABLE_NEAR - TABLE_TOP) * scale;
  return {
    scale,
    left: (size.width - width) / 2,
    top: stripHeight + (free - height) / 2,
    width,
    height,
    stripHeight,
  };
};

/** A table point as pixels in the seat region. */
export const toPixels = (layout: TableLayout, x: number, y: number): { x: number; y: number } => ({
  x: layout.left + x * layout.scale,
  y: layout.top + (y - TABLE_TOP) * layout.scale,
});

/** Whether a touch at this seat-frame point may start a swipe: the lower 40% of the seat's half. */
export const canStartAt = (size: { height: number }, point: { y: number }): boolean =>
  point.y >= size.height * (1 - START_SHARE);

/** How far a ball has flown, 0 at the throw and 1 at its mark. */
export const flightProgress = (tick: number, start: number, still: boolean): number =>
  still ? 1 : Math.min(1, Math.max(0, (tick - start) / ARRIVE_TICKS));

/** True while the beat after the ball is on and the ball has not landed yet. */
export const inAir = (progress: number, phase: CupView["phase"]): boolean =>
  phase === "flight" && progress < 1;

export const RESULT_TEXT: Readonly<Record<TossKind, string>> = {
  splash: "Splash!",
  "rim-in": "Rim and in!",
  "rim-out": "Off the rim",
  table: "Bounced out",
  off: "Off the table",
  lost: "Time is up",
};

/** Whether a toss took a cup. */
export const tookCup = (toss: Toss): boolean => toss.kind === "splash" || toss.kind === "rim-in";

/** Where the ball ends its trip after the landing mark: a missed table landing hops on, the rest stay. */
export const finalPoint = (toss: Toss): { x: number; y: number } =>
  toss.kind === "table" ? { x: toss.x, y: toss.y - TABLE_HOP } : { x: toss.x, y: toss.y };
