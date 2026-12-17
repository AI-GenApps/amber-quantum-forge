import type { Page } from "@playwright/test";
import type { Drive } from "../batch-01/play";
import { dragSpot, tapId, tapSpot } from "../batch-02/touch";
import { seatsFor } from "../batch-04/seat";
import {
  attrAt,
  centreOf,
  flip,
  hold,
  nearestCentre,
  type Pt,
  wait,
  zoneBox,
  zoneCentre,
} from "../batch-08/kit";
import { createTouchDevice, freshTouchId, type SeatId } from "../helpers/index";

/** Sideways drag lengths (pixels) a stack pass cycles through, left and right of the middle. */
const SLIDES = [-90, 40, 0, 110, -40, 70, -110, 20];

/**
 * #19 Critter Stack and #99 Wobble Stack: the seat on turn drags the hovering piece sideways, turns
 * it once in a while, and presses DROP. Only one seat acts at a time, and the bot's turn is waited out.
 */
export const stack: Drive = async ({ page, mode, n, cdp }) => {
  const root = "[data-testid='stack-p1']";
  if ((await attrAt(page, root, "data-turn")) !== "turn") {
    await wait(150);
    return 0;
  }
  const seat = (await attrAt(page, root, "data-active")) as SeatId;
  if (!seatsFor(mode).includes(seat)) {
    await wait(150);
    return 0;
  }
  const from = await zoneCentre(page, seat);
  const slide = (SLIDES[n % SLIDES.length] as number) * flip(seat);
  await dragSpot(page, cdp, from, { x: from.x + slide, y: from.y }, 4);
  let sent = 1;
  if (n % 3 === 0) {
    await tapSpot(cdp, from, 60);
    sent += 1;
    await wait(80);
  }
  if (await tapId(page, cdp, `drop-${seat}`)) sent += 1;
  await wait(700);
  return sent;
};

/** Longest wait (ms) for a frog to slide under the fly before the shot. */
const SLIDE_WAIT_MS = 1_400;

/**
 * #51 Frog Flies: each seat holds one finger, slides its frog under the fly (the finger follows the
 * fly's side-to-side position), then a second finger taps to shoot while the first stays down.
 */
export const frogFlies: Drive = async ({ page, mode, cdp }) => {
  const seats = seatsFor(mode);
  const device = createTouchDevice(cdp);
  const finger = new Map(seats.map((seat) => [seat, freshTouchId()] as const));
  const starts = await Promise.all(seats.map((seat) => zoneCentre(page, seat)));
  await device.down(
    seats.map((seat, i) => ({ ...(starts[i] as Pt), id: finger.get(seat) as number })),
  );
  const begun = Date.now();
  const aligned = new Set<SeatId>();
  while (aligned.size < seats.length && Date.now() - begun < SLIDE_WAIT_MS) {
    for (const seat of seats) {
      const fly = await centreOf(page, `[data-testid='ff-fly-${seat}']`);
      const frog = await centreOf(page, `[data-testid='ff-frog-me-${seat}']`);
      const start = starts[seats.indexOf(seat)] as Pt;
      if (!fly || !frog) continue;
      await device.move([{ id: finger.get(seat) as number, x: fly.x, y: start.y }]);
      if (Math.abs(fly.x - frog.x) < 10) aligned.add(seat);
    }
    await wait(80);
  }
  const shots = seats.map((seat) => ({ id: freshTouchId(), seat }));
  for (const { id, seat } of shots) {
    const start = starts[seats.indexOf(seat)] as Pt;
    await device.down([{ x: start.x + 30, y: start.y, id }]);
  }
  await wait(40);
  await device.up(shots.map((shot) => shot.id));
  await wait(60);
  await device.up(seats.map((seat) => finger.get(seat) as number));
  await wait(1_100);
  return seats.length;
};

/** A slow side-to-side sway over the zone: a thumb that does not aim at anything. */
const sway = async (page: Page, seat: SeatId, n: number, step: number): Promise<Pt> => {
  const box = await zoneBox(page, seat);
  const phase = n * 1.3 + step * 0.9 + (seat === "p2" ? 2 : 0);
  return {
    x: box.x + box.width / 2 + Math.sin(phase) * (box.width / 2 - 30),
    y: box.y + box.height / 2,
  };
};

/** #101 Brick Rally: the first seat slides its paddle under the nearest ball; a friend's seat 2 sways. */
export const brickRally: Drive = async ({ page, mode, n, cdp }) => {
  const seats = seatsFor(mode);
  const plans = seats.map((seat) => ({
    seat,
    at: async (step: number): Promise<Pt> => {
      if (seat === "p2") return sway(page, seat, n, step);
      const box = await zoneBox(page, seat);
      const paddle = await centreOf(page, `[data-testid='rally-paddle-own-${seat}']`);
      const ball = paddle
        ? await nearestCentre(page, `[data-testid^='rally-ball-'][data-testid$='-${seat}']`, paddle)
        : null;
      const x = ball ? ball.x : box.x + box.width / 2;
      return {
        x: Math.min(box.x + box.width - 14, Math.max(box.x + 14, x)),
        y: box.y + box.height / 2,
      };
    },
  }));
  await hold(cdp, plans, { steps: 5, stepMs: 110 });
  return seats.length;
};

/**
 * #102 Table Tennis: the first seat's finger follows the ball (kept inside the seat's zone; when the
 * ball is on the far side the racket waits near its own end); a friend's seat 2 sways.
 */
export const tableTennis: Drive = async ({ page, mode, n, cdp }) => {
  const seats = seatsFor(mode);
  const plans = seats.map((seat) => ({
    seat,
    at: async (step: number): Promise<Pt> => {
      if (seat === "p2") return sway(page, seat, n, step);
      const box = await zoneBox(page, seat);
      const ball = await centreOf(page, `[data-testid='tennis-${seat}'] [data-testid='ball']`);
      const inside = ball && ball.y >= box.y && ball.y <= box.y + box.height;
      const home = box.y + box.height / 2 + flip(seat) * box.height * 0.25;
      return {
        x: Math.min(
          box.x + box.width - 14,
          Math.max(box.x + 14, ball ? ball.x : box.x + box.width / 2),
        ),
        y: inside && ball ? ball.y : home,
      };
    },
  }));
  await hold(cdp, plans, { steps: 5, stepMs: 90 });
  return seats.length;
};

/**
 * #85 Flow Hoops: each seat taps the button that pushes its ball toward the middle of the tank
 * (the left button sends the ball right). The second seat of a friend match taps blind.
 */
export const flowHoops: Drive = async ({ page, mode, n, cdp }) => {
  let sent = 0;
  for (const seat of seatsFor(mode)) {
    const x = Number(await attrAt(page, `[data-testid='fh-tank-${seat}-ball']`, "data-x"));
    const left = Number.isFinite(x) && !(seat === "p2" && mode === "friend") ? x < 50 : n % 2 === 0;
    if (await tapId(page, cdp, `fh-btn-${left ? "left" : "right"}-${seat}`)) sent += 1;
  }
  await wait(140);
  return sent;
};
