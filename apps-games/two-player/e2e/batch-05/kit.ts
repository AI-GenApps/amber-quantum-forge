import type { CDPSession } from "@playwright/test";
import { errors, type Page } from "@playwright/test";
import {
  createTouchDevice,
  freshTouchId,
  type SeatId,
  type SeatSpot,
  seatPoint,
} from "../helpers/index";

/**
 * Waits frame by frame for a check that runs in the page to return something other than null, and
 * gives back what it returned. Null when the time ran out: a driver then simply tries again.
 */
export const pollFor = async <Arg, Result>(
  page: Page,
  check: (arg: Arg) => Result | null,
  arg: Arg,
  timeoutMs: number,
): Promise<Result | null> => {
  try {
    const handle = await page.waitForFunction(check as (a: unknown) => unknown, arg, {
      polling: "raf",
      timeout: timeoutMs,
    });
    return (await handle.jsonValue()) as Result;
  } catch (error) {
    if (error instanceof errors.TimeoutError) return null;
    throw error;
  }
};

/** One tap with the seats' fingers landing in a single event, as two thumbs would. */
export const tapSeatsTogether = async (
  page: Page,
  cdp: CDPSession,
  seats: readonly SeatId[],
  spot?: SeatSpot,
  holdMs = 30,
): Promise<void> => {
  if (seats.length === 0) return;
  const device = createTouchDevice(cdp);
  const points = [];
  for (const seat of seats)
    points.push({ ...(await seatPoint(page, seat, spot)), id: freshTouchId() });
  await device.down(points);
  await new Promise((resolve) => setTimeout(resolve, holdMs));
  await device.up(points.map((p) => p.id));
};
