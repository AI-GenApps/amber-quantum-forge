import type { CDPSession, Page } from "@playwright/test";

export type SeatId = "p1" | "p2";

export interface TouchPoint {
  x: number;
  y: number;
  id: number;
}

/** A point inside a seat's region, in fractions of its width and height, in the seat's own upright frame. */
export type SeatSpot = readonly [fx: number, fy: number];

export const CENTRE: SeatSpot = [0.5, 0.5];

/**
 * Real multi-touch through the Chrome DevTools Protocol. The device remembers which fingers are
 * down and sends the whole set with every event, as a phone does, so several fingers (in one seat
 * or in both) can land in one event, move together and lift one by one.
 */
export interface TouchDevice {
  /** Puts fingers down; all of them land in one event. */
  down(points: readonly TouchPoint[]): Promise<void>;
  /** Moves some of the fingers that are down. */
  move(points: readonly TouchPoint[]): Promise<void>;
  /** Lifts the named fingers; the others stay down. */
  up(ids: readonly number[]): Promise<void>;
  /** Lifts every finger. */
  release(): Promise<void>;
  /** The ids of fingers currently down. */
  active(): readonly number[];
}

export const createTouchDevice = (cdp: CDPSession): TouchDevice => {
  const down = new Map<number, TouchPoint>();
  const send = (type: "touchStart" | "touchMove" | "touchEnd") =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...down.values()] });
  return {
    async down(points) {
      for (const point of points) down.set(point.id, point);
      await send("touchStart");
    },
    async move(points) {
      for (const point of points) {
        if (!down.has(point.id)) throw new Error(`touch ${point.id} is not down`);
        down.set(point.id, point);
      }
      await send("touchMove");
    },
    async up(ids) {
      for (const id of ids) {
        if (!down.has(id)) throw new Error(`touch ${id} is not down`);
        down.delete(id);
      }
      await send("touchEnd");
    },
    async release() {
      down.clear();
      await send("touchEnd");
    },
    active: () => [...down.keys()],
  };
};

/** The centre of an element, with an offset (to keep two fingers apart). */
export const centre = async (page: Page, testId: string, dx = 0, dy = 0) => {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`no box for ${testId}`);
  return { x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 + dy };
};

/**
 * Screen position of a spot in a seat's region. The top seat is turned half a turn, so its upright
 * frame is mirrored: the same script then reads the same for both players.
 */
export const seatPoint = async (page: Page, seat: SeatId, spot: SeatSpot = CENTRE) => {
  const box = await page.getByTestId(`zone-${seat}`).boundingBox();
  if (!box) throw new Error(`no touch zone for ${seat}`);
  const [fx, fy] = spot;
  const ux = seat === "p1" ? fx : 1 - fx;
  const uy = seat === "p1" ? fy : 1 - fy;
  return { x: box.x + box.width * ux, y: box.y + box.height * uy };
};

/** Numbers for the first finger of a script; later ones count up from there. */
let nextTouchId = 100;
export const freshTouchId = (): number => {
  nextTouchId += 1;
  return nextTouchId;
};
