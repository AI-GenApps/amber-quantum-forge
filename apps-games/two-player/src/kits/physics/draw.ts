import type { Body, World } from "@web-games/two-player-core/kits/physics";
import { PALETTE } from "../../theme";
import type { Viewport } from "./viewport";

/** The slice of CanvasRenderingContext2D the renderer uses; a recorder can stand in for it in tests. */
export interface DrawContext {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  globalAlpha: number;
  save(): void;
  restore(): void;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  arc(x: number, y: number, r: number, start: number, end: number): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  fill(): void;
  stroke(): void;
  setLineDash(segments: number[]): void;
}

export interface BodyStyle {
  readonly fill: string;
  readonly stroke: string;
  readonly lineWidth: number;
  /** Sensors draw as a dashed, see-through zone. */
  readonly zone: boolean;
}

export type StyleResolver = (body: Body) => BodyStyle;

/** Original palette by role: walls and obstacles mist, seat paddles coral and teal, loose pieces butter. */
export const defaultStyle: StyleResolver = (body) => {
  if (body.sensor)
    return { fill: PALETTE.butter, stroke: PALETTE.butter, lineWidth: 1.5, zone: true };
  if (body.label.endsWith("p1"))
    return { fill: PALETTE.coral, stroke: PALETTE.paper, lineWidth: 2, zone: false };
  if (body.label.endsWith("p2"))
    return { fill: PALETTE.teal, stroke: PALETTE.paper, lineWidth: 2, zone: false };
  if (body.type === "dynamic")
    return { fill: PALETTE.butter, stroke: PALETTE.ink, lineWidth: 2, zone: false };
  return { fill: PALETTE.inkRaised, stroke: PALETTE.mist, lineWidth: 3, zone: false };
};

export interface DrawOptions {
  readonly viewport: Viewport;
  readonly style?: StyleResolver;
  /** Positions at the previous fixed step, from `capturePositions`; blends toward the current step. */
  readonly previous?: ReadonlyMap<number, { x: number; y: number }>;
  /** 0 to 1, how far the render time is into the next step. Used with `previous`. */
  readonly alpha?: number;
  readonly background?: string;
}

/** Remembers where every body is, to interpolate against after the next fixed step. */
export const capturePositions = (world: World): Map<number, { x: number; y: number }> =>
  new Map(world.bodies.map((body) => [body.id, { x: body.x, y: body.y }]));

const place = (body: Body, options: DrawOptions): { x: number; y: number } => {
  const before = options.previous?.get(body.id);
  if (!before || body.type === "static") return { x: body.x, y: body.y };
  const t = Math.min(Math.max(options.alpha ?? 1, 0), 1);
  return { x: before.x + (body.x - before.x) * t, y: before.y + (body.y - before.y) * t };
};

const paint = (ctx: DrawContext, style: BodyStyle): void => {
  ctx.globalAlpha = style.zone ? 0.25 : 1;
  ctx.fillStyle = style.fill;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = style.lineWidth;
  ctx.setLineDash(style.zone ? [6, 6] : []);
  ctx.stroke();
  ctx.setLineDash([]);
};

const drawBody = (ctx: DrawContext, body: Body, options: DrawOptions): void => {
  const style = (options.style ?? defaultStyle)(body);
  const { x, y } = place(body, options);
  const shape = body.shape;
  ctx.beginPath();
  if (shape.type === "circle") {
    ctx.arc(x, y, shape.r, 0, Math.PI * 2);
    paint(ctx, style);
    if (!style.zone) {
      // A small highlight keeps round pieces readable against the dark field.
      ctx.beginPath();
      ctx.arc(x - shape.r * 0.3, y - shape.r * 0.3, shape.r * 0.25, 0, Math.PI * 2);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = PALETTE.paper;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (shape.type === "aabb") {
    ctx.rect(x - shape.hw, y - shape.hh, shape.hw * 2, shape.hh * 2);
    paint(ctx, style);
  } else {
    ctx.lineCap = "round";
    ctx.moveTo(x + shape.ax, y + shape.ay);
    ctx.lineTo(x + shape.bx, y + shape.by);
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = style.lineWidth;
    ctx.stroke();
  }
};

/** Draws every body of the world, scaled to the viewport. Does not touch the DOM. */
export const drawWorld = (ctx: DrawContext, world: World, options: DrawOptions): void => {
  const { viewport } = options;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, viewport.pixelWidth, viewport.pixelHeight);
  ctx.save();
  if (options.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, viewport.pixelWidth, viewport.pixelHeight);
  }
  ctx.setTransform(viewport.scale, 0, 0, viewport.scale, 0, 0);
  for (const body of world.bodies) drawBody(ctx, body, options);
  ctx.restore();
};
