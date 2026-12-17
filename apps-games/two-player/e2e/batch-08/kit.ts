import type { CDPSession, Page } from "@playwright/test";
import { wait } from "../batch-06/kit";
import { createTouchDevice, freshTouchId, type SeatId, seatPoint } from "../helpers/index";

export { wait };

/** A point on the screen, in CSS pixels. */
export interface Pt {
  x: number;
  y: number;
}

/** Screen centre of the first element that matches, or null when it is not on the page. */
export const centreOf = (page: Page, selector: string): Promise<Pt | null> =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, selector);

/** Screen centre of the element under `root` that is nearest to `from`, or null. */
export const nearestCentre = (
  page: Page,
  selector: string,
  from: Pt,
  filter?: { attr: string; value: string },
): Promise<Pt | null> =>
  page.evaluate(
    ([sel, origin, only]) => {
      let best: { x: number; y: number } | null = null;
      let bestD = Number.POSITIVE_INFINITY;
      for (const el of document.querySelectorAll(sel as string)) {
        if (only && el.getAttribute(only.attr) !== only.value) continue;
        const r = el.getBoundingClientRect();
        const x = r.x + r.width / 2;
        const y = r.y + r.height / 2;
        const d = Math.hypot(x - origin.x, y - origin.y);
        if (d < bestD) {
          bestD = d;
          best = { x, y };
        }
      }
      return best;
    },
    [selector, from, filter ?? null] as const,
  );

/** One attribute of the first match, or "". */
export const attrAt = (page: Page, selector: string, attr: string): Promise<string> =>
  page.evaluate(
    ([sel, name]) => document.querySelector(sel as string)?.getAttribute(name as string) ?? "",
    [selector, attr] as const,
  );

/** The screen box of a seat's touch zone. */
export const zoneBox = async (page: Page, seat: SeatId) => {
  const box = await page.getByTestId(`zone-${seat}`).boundingBox();
  if (!box) throw new Error(`no touch zone for ${seat}`);
  return box;
};

/** The middle of a seat's zone: where a thumb lands. */
export const zoneCentre = (page: Page, seat: SeatId): Promise<Pt> => seatPoint(page, seat);

/** One finger of a hold: where it lands, then where it is at each step. */
export interface HoldPlan {
  seat: SeatId;
  /** Screen point for step `i` (0 is the landing point). Called once per step, in order. */
  at: (step: number) => Promise<Pt>;
}

export interface HoldOptions {
  /** Moves after the landing. */
  steps: number;
  /** Pause after each move. */
  stepMs: number;
}

/**
 * One finger per plan, all down in one touch event (both seats' thumbs), each moved to the point
 * its plan gives at every step, then all lifted. Screen space: the shell turns the top seat's
 * touches into its own frame, so a plan that aims at things on the screen needs no flipping.
 */
export const hold = async (
  cdp: CDPSession,
  plans: readonly HoldPlan[],
  { steps, stepMs }: HoldOptions,
): Promise<void> => {
  if (plans.length === 0) return;
  const device = createTouchDevice(cdp);
  const ids = plans.map(() => freshTouchId());
  const start = await Promise.all(plans.map((plan) => plan.at(0)));
  await device.down(plans.map((_, i) => ({ ...(start[i] as Pt), id: ids[i] as number })));
  for (let step = 1; step <= steps; step += 1) {
    await wait(stepMs);
    const points = await Promise.all(plans.map((plan) => plan.at(step)));
    await device.move(plans.map((_, i) => ({ ...(points[i] as Pt), id: ids[i] as number })));
  }
  await wait(stepMs);
  await device.up(ids);
};

/** A point `reach` pixels from `start` in the direction of the unit vector (dx, dy). */
export const along = (start: Pt, dx: number, dy: number, reach: number): Pt => ({
  x: start.x + dx * reach,
  y: start.y + dy * reach,
});

/** The unit vector from a to b, or (0, 0) when they coincide. */
export const unit = (a: Pt, b: Pt): { dx: number; dy: number } => {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  return length < 1 ? { dx: 0, dy: 0 } : { dx: (b.x - a.x) / length, dy: (b.y - a.y) / length };
};

/** One tap at a screen point. */
export const tap = async (cdp: CDPSession, at: Pt, holdMs = 40): Promise<void> => {
  const device = createTouchDevice(cdp);
  const id = freshTouchId();
  await device.down([{ ...at, id }]);
  await wait(holdMs);
  await device.up([id]);
};

/** A swipe from a point along a screen-space offset, ending with the finger lifted. */
export const swipe = async (
  cdp: CDPSession,
  from: Pt,
  offset: { dx: number; dy: number },
  steps = 6,
  stepMs = 8,
): Promise<void> => {
  const device = createTouchDevice(cdp);
  const id = freshTouchId();
  await device.down([{ ...from, id }]);
  for (let i = 1; i <= steps; i += 1) {
    await device.move([
      { id, x: from.x + (offset.dx * i) / steps, y: from.y + (offset.dy * i) / steps },
    ]);
    await wait(stepMs);
  }
  await device.up([id]);
};

/** The top seat is turned half a turn: a move in its own frame is the opposite move on the screen. */
export const flip = (seat: SeatId): 1 | -1 => (seat === "p1" ? 1 : -1);
