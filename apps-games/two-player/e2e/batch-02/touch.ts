import type { CDPSession, Page } from "@playwright/test";
import { createTouchDevice, freshTouchId } from "../helpers/index";

/** A screen point and the page it lives on, so the drivers read like "tap that cell". */
export interface Spot {
  x: number;
  y: number;
}

/** Centre of an element's box on screen, or null when the element is not there. */
export const spotOf = async (page: Page, testId: string): Promise<Spot | null> => {
  const target = page.getByTestId(testId).first();
  if ((await target.count()) === 0) return null;
  const box = await target.boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
};

/** A thumb stays down for a few frames; a zero-length tap would hide redraws between press and lift. */
export const TAP_HOLD_MS = 90;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** One finger down and up on a screen point: a tap through the seat zone, held like a real thumb. */
export const tapSpot = async (cdp: CDPSession, at: Spot, holdMs = TAP_HOLD_MS): Promise<void> => {
  const device = createTouchDevice(cdp);
  const id = freshTouchId();
  await device.down([{ ...at, id }]);
  await wait(holdMs);
  await device.up([id]);
};

/** Press on `from`, slide to `to` in a few steps, lift: the press, slide and lift gesture. */
export const dragSpot = async (
  page: Page,
  cdp: CDPSession,
  from: Spot,
  to: Spot,
  steps = 6,
): Promise<void> => {
  const device = createTouchDevice(cdp);
  const id = freshTouchId();
  await device.down([{ ...from, id }]);
  await page.waitForTimeout(TAP_HOLD_MS);
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    await device.move([{ id, x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }]);
    await page.waitForTimeout(32);
  }
  await page.waitForTimeout(TAP_HOLD_MS);
  await device.up([id]);
};

/** Taps the centre of the element with this test id. Returns false when it is not on screen. */
export const tapId = async (page: Page, cdp: CDPSession, testId: string): Promise<boolean> => {
  const at = await spotOf(page, testId);
  if (!at) return false;
  await tapSpot(cdp, at);
  return true;
};

/** Picks one entry of a list, varying with the pass number so a run does not repeat one move. */
export const pick = <T>(items: readonly T[], n: number, stride = 7): T | undefined =>
  items.length === 0 ? undefined : items[(n * stride) % items.length];
