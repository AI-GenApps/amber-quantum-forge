import type { CDPSession, Page } from "@playwright/test";
import {
  createTouchDevice,
  freshTouchId,
  type SeatId,
  type SeatSpot,
  seatPoint,
} from "../helpers/index";

export type { SeatId };

/** A finger held on a seat zone just long enough for the game to see the press and the lift. */
export const TOUCH_HOLD_MS = 40;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** One tap at a screen point. */
export const tapPoint = async (
  cdp: CDPSession,
  at: { x: number; y: number },
  holdMs = TOUCH_HOLD_MS,
): Promise<void> => {
  const device = createTouchDevice(cdp);
  const id = freshTouchId();
  await device.down([{ ...at, id }]);
  await wait(holdMs);
  await device.up([id]);
};

/** One tap anywhere in a seat's half (the middle by default). */
export const tapSeat = async (
  page: Page,
  cdp: CDPSession,
  seat: SeatId,
  spot?: SeatSpot,
  holdMs = TOUCH_HOLD_MS,
): Promise<void> => tapPoint(cdp, await seatPoint(page, seat, spot), holdMs);

/** Several taps in a row, as fast as the page takes them. */
export const mashSeat = async (
  page: Page,
  cdp: CDPSession,
  seat: SeatId,
  count: number,
  spot?: SeatSpot,
): Promise<void> => {
  const at = await seatPoint(page, seat, spot);
  const device = createTouchDevice(cdp);
  for (let n = 0; n < count; n += 1) {
    const id = freshTouchId();
    await device.down([{ ...at, id }]);
    await device.up([id]);
  }
};

/** What a driver reads off one element: where it is on screen and its data attributes. */
export interface Reading {
  x: number;
  y: number;
  data: Record<string, string>;
}

/** Every element that matches the selector: centre on screen plus its `data-*` attributes. */
export const readAll = (page: Page, selector: string): Promise<Reading[]> =>
  page.evaluate((sel) => {
    const found: { x: number; y: number; data: Record<string, string> }[] = [];
    for (const el of document.querySelectorAll(sel)) {
      const box = el.getBoundingClientRect();
      const data: Record<string, string> = { testid: el.getAttribute("data-testid") ?? "" };
      for (const name of el.getAttributeNames()) {
        if (name.startsWith("data-")) data[name.slice(5)] = el.getAttribute(name) ?? "";
      }
      found.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, data });
    }
    return found;
  }, selector);

/** The seat of a pass: both seats in turn for a friend match, the bottom seat against the bot. */
export const seatsFor = (mode: "friend" | "bot"): readonly SeatId[] =>
  mode === "friend" ? ["p1", "p2"] : ["p1"];

/** The text of an element, or "" when it is not on screen. */
export const textOf = (page: Page, testId: string): Promise<string> =>
  page.evaluate((id) => document.querySelector(`[data-testid='${id}']`)?.textContent ?? "", testId);

export const attrOf = (page: Page, testId: string, attr: string): Promise<string> =>
  page.evaluate(
    ([id, name]) => document.querySelector(`[data-testid='${id}']`)?.getAttribute(name ?? "") ?? "",
    [testId, attr] as const,
  );

export { wait };
