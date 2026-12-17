import type { CDPSession, Page } from "@playwright/test";
import { createTouchDevice, freshTouchId, type SeatId } from "../helpers/index";

export { wait, zoneSize } from "../batch-06/kit";

/** Screen centre and size of the first element that matches, or null when it is not on the page. */
export interface Centre {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const centreOf = (page: Page, selector: string): Promise<Centre | null> =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
  }, selector);

/** The data attributes of the first match (names without the `data-` prefix), or null. */
export const dataOf = (page: Page, selector: string): Promise<Record<string, string> | null> =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const out: Record<string, string> = {};
    for (const name of el.getAttributeNames()) {
      if (name.startsWith("data-")) out[name.slice(5)] = el.getAttribute(name) ?? "";
    }
    return out;
  }, selector);

/** The text of the first match, or "". */
export const textAt = (page: Page, selector: string): Promise<string> =>
  page.evaluate((sel) => document.querySelector(sel)?.textContent ?? "", selector);

/** How many elements match. */
export const countOf = (page: Page, selector: string): Promise<number> =>
  page.evaluate((sel) => document.querySelectorAll(sel).length, selector);

/** The seat's picture scale: pixels per picture unit of an svg, from its own box and view box. */
export const fitOf = (page: Page, selector: string, vbW: number, vbH: number): Promise<number> =>
  page.evaluate(
    ([sel, w, h]) => {
      const el = document.querySelector(sel as string);
      if (!el) return 1;
      const r = el.getBoundingClientRect();
      return Math.min(r.width / (w as number), r.height / (h as number));
    },
    [selector, vbW, vbH] as const,
  );

/** The top seat is turned half a turn: a move in its own frame is the opposite move on the screen. */
export const signOf = (seat: SeatId): 1 | -1 => (seat === "p1" ? 1 : -1);

export interface Offset {
  dx: number;
  dy: number;
}

export interface FingerPlan {
  /** Screen point where the finger lands. */
  from: { x: number; y: number };
  /** Offsets from the landing point in the seat's own upright frame, visited in order. */
  path: readonly Offset[];
  moveMs?: number;
  /** How long the finger stays down after the last move. */
  holdMs?: number;
}

/** One finger of one seat: down at a screen point, along a path in the seat's frame, up. */
export const finger = async (cdp: CDPSession, seat: SeatId, plan: FingerPlan): Promise<void> => {
  const device = createTouchDevice(cdp);
  const id = freshTouchId();
  const s = signOf(seat);
  await device.down([{ ...plan.from, id }]);
  for (const step of plan.path) {
    await device.move([{ id, x: plan.from.x + s * step.dx, y: plan.from.y + s * step.dy }]);
    if (plan.moveMs) await new Promise((resolve) => setTimeout(resolve, plan.moveMs));
  }
  if (plan.holdMs) await new Promise((resolve) => setTimeout(resolve, plan.holdMs));
  await device.up([id]);
};

/** `steps` offsets that walk in a straight line from 0 to `end`, the last one being `end`. */
export const line = (end: Offset, steps: number): Offset[] =>
  Array.from({ length: steps }, (_, i) => ({
    dx: (end.dx * (i + 1)) / steps,
    dy: (end.dy * (i + 1)) / steps,
  }));

/** The same walk with a sideways bow in the middle: positive `bow` pulls the middle to the right of travel. */
export const bowed = (end: Offset, steps: number, bow: number): Offset[] => {
  const length = Math.hypot(end.dx, end.dy) || 1;
  const nx = -end.dy / length;
  const ny = end.dx / length;
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    const lift = bow * Math.sin(Math.PI * t);
    return { dx: end.dx * t + nx * lift, dy: end.dy * t + ny * lift };
  });
};

/** What a seat's root says: its data attributes (phase, turn, stage), or null before it is on the page. */
export const seatState = async (
  page: Page,
  root: string,
): Promise<{ phase: string; turn: string; stage: string } | null> => {
  const data = await dataOf(page, `[data-testid='${root}']`);
  return data ? { phase: data.phase ?? "", turn: data.turn ?? "", stage: data.stage ?? "" } : null;
};
