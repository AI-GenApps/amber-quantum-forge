import {
  FIELD_HEIGHT,
  FIELD_WIDTH,
  RAIL_CENTRE,
  RAIL_SWING,
  type RocketView,
} from "@web-games/two-player-core/games/49-rocket-barrage";

export interface FieldLayout {
  /** Pixels per field unit. */
  readonly scale: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** The 100 by 160 field fitted into a seat region, centred, with a little air round it. */
export const fieldLayout = (size: { width: number; height: number }): FieldLayout => {
  const scale = Math.max(
    1,
    Math.min((size.width - 16) / FIELD_WIDTH, (size.height - 8) / FIELD_HEIGHT),
  );
  const width = FIELD_WIDTH * scale;
  const height = FIELD_HEIGHT * scale;
  return { scale, left: (size.width - width) / 2, top: (size.height - height) / 2, width, height };
};

export const toPixels = (layout: FieldLayout, x: number, y: number): { x: number; y: number } => ({
  x: layout.left + x * layout.scale,
  y: layout.top + y * layout.scale,
});

/** The rail a wheel slides on, as its two end x values. */
export const RAIL = { from: RAIL_CENTRE - RAIL_SWING, to: RAIL_CENTRE + RAIL_SWING } as const;

/** The angle a rocket points, in degrees clockwise from straight up, for a velocity on screen. */
export const rocketAngle = (rocket: Pick<RocketView, "vx" | "vy">): number =>
  (Math.atan2(rocket.vx, -rocket.vy) * 180) / Math.PI;

/** The angle of a launcher's rocket on its wheel: own wheel points up, the rival's points down. */
export const restAngle = (heading: number, own: boolean): number => (own ? heading : 180 + heading);

/** The unit direction a launcher aims on screen for a heading. */
export const aimOnScreen = (heading: number, own: boolean): { x: number; y: number } => {
  const radians = (heading * Math.PI) / 180;
  const sign = own ? 1 : -1;
  return { x: sign * Math.sin(radians), y: -sign * Math.cos(radians) };
};

export interface Star {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** A fixed scatter of soft stars: the same sky every time, so nothing here is random. */
export const STARS: readonly Star[] = Array.from({ length: 22 }, (_, i) => {
  const a = (i * 47 + 13) % 97;
  const b = (i * 71 + 29) % 151;
  return { x: 3 + a, y: 4 + b, r: 0.35 + ((i * 13) % 5) * 0.12 };
});

/** Steps a hit burst stays on screen. */
export const BURST_TICKS = 26;

/** How full the reload ring is, 0 just fired to 1 ready. */
export const reloadShare = (readyIn: number, reload: number): number =>
  Math.min(1, Math.max(0, 1 - readyIn / reload));
