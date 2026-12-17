import type { CDPSession, Page } from "@playwright/test";
import {
  createTouchDevice,
  freshTouchId,
  type SeatId,
  type SeatSpot,
  seatPoint,
} from "../helpers/index";

export { pollFor, tapSeatsTogether } from "../batch-05/kit";

/** A pass of a continuous driver lasts this long before the play loop looks at the match again. */
export const PASS_MS = 2200;

export const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** One tap by a seat at a spot in its own frame. */
export interface SeatTap {
  seat: SeatId;
  at?: SeatSpot;
}

/** Several taps that land in one touch event (two thumbs, or both seats), held a moment, then lifted. */
export const tapSpots = async (
  page: Page,
  cdp: CDPSession,
  taps: readonly SeatTap[],
  holdMs = 30,
): Promise<void> => {
  if (taps.length === 0) return;
  const device = createTouchDevice(cdp);
  const points = [];
  for (const tap of taps) {
    points.push({ ...(await seatPoint(page, tap.seat, tap.at)), id: freshTouchId() });
  }
  await device.down(points);
  await wait(holdMs);
  await device.up(points.map((p) => p.id));
};

/** The size of a seat's touch zone: pixels, to turn arena units into spot fractions. */
export const zoneSize = async (page: Page, seat: SeatId): Promise<{ w: number; h: number }> => {
  const box = await page.getByTestId(`zone-${seat}`).boundingBox();
  if (!box) throw new Error(`no touch zone for ${seat}`);
  return { w: box.width, h: box.height };
};
