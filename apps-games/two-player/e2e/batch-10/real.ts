import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import { flip, hold } from "../batch-08/kit";
import { createTouchDevice, freshTouchId, type SeatId, seatPoint } from "../helpers/index";
import {
  attrAt,
  centreOf,
  type Heading,
  type Journey,
  type Pt,
  together,
  unit,
  wait,
  within,
} from "./kit";

const REACH = 28;

/** A circle that keeps a stick moving; the two seats turn opposite ways. */
const wander = (seat: SeatId, step: number, n: number): { dx: number; dy: number } => {
  const angle = step * 0.95 + n * 1.7 + (seat === "p2" ? Math.PI : 0);
  return { dx: Math.cos(angle), dy: Math.sin(angle) };
};

/**
 * A virtual-stick pass: each seat's thumb lands in the middle of its half, tilts as the heading
 * says for `steps` steps and lifts, both thumbs in one touch event.
 */
export const stickRun =
  (heading: Heading, steps = 6, stepMs = 130): Drive =>
  async ({ page, mode, n, cdp }) => {
    const seats = seatsFor(mode);
    const plans = await Promise.all(
      seats.map(async (seat) => {
        const start = await seatPoint(page, seat);
        return {
          seat,
          at: async (step: number): Promise<Pt> => {
            if (step === 0) return start;
            const d = await heading(page, seat, step, n);
            return { x: start.x + d.dx * REACH, y: start.y + d.dy * REACH };
          },
        };
      }),
    );
    await hold(cdp, plans, { steps, stepMs });
    return seats.length;
  };

const toward = (me: Pt | null, goal: Pt | null, fallback: { dx: number; dy: number }) => {
  if (!me || !goal) return fallback;
  const line = unit(me, goal);
  return line.dx === 0 && line.dy === 0 ? fallback : line;
};

/** #112 Hoops Duel: run to the ball; carrying it, run at the far hoop (lifting the thumb shoots). */
export const hoopsDuel: Heading = async (page, seat, step, n) => {
  const root = `hd-${seat}`;
  const me = await centreOf(page, `[data-testid='hd-player-own-${seat}']`);
  const carrying =
    (await attrAt(page, `[data-testid='hd-player-own-${seat}']`, "data-carrying")) === "true";
  const goal = await centreOf(page, within(root, carrying ? "hoop-target" : "ball"));
  return toward(me, goal, wander(seat, step, n));
};

/** The centreline of the circuit: a stadium whose straights run along x = 30 and x = 70. */
const MID_X = 50;
const R = 20;
const TOP_Y = 60;
const BOTTOM_Y = 130;
const STRAIGHT = BOTTOM_Y - TOP_Y;
const ARC = Math.PI * R;
const LAP = 2 * STRAIGHT + 2 * ARC;
const LOOK = 16;

/** Arc length of the centreline point nearest to (x, y), from the foot of the left straight. */
const along = (x: number, y: number): number => {
  if (y < TOP_Y) return STRAIGHT + R * Math.atan2(-(y - TOP_Y), -(x - MID_X));
  if (y > BOTTOM_Y) return 2 * STRAIGHT + ARC + R * Math.atan2(y - BOTTOM_Y, x - MID_X);
  return x < MID_X ? BOTTOM_Y - y : STRAIGHT + ARC + (y - TOP_Y);
};

/** The centreline point at arc length `u`, going up the left straight and round clockwise. */
const centreAt = (u: number): Pt => {
  const s = ((u % LAP) + LAP) % LAP;
  if (s < STRAIGHT) return { x: MID_X - R, y: BOTTOM_Y - s };
  if (s < STRAIGHT + ARC) {
    const a = Math.PI + (s - STRAIGHT) / R;
    return { x: MID_X + R * Math.cos(a), y: TOP_Y + R * Math.sin(a) };
  }
  if (s < 2 * STRAIGHT + ARC) return { x: MID_X + R, y: TOP_Y + (s - STRAIGHT - ARC) };
  const a = (s - 2 * STRAIGHT - ARC) / R;
  return { x: MID_X + R * Math.cos(a), y: BOTTOM_Y + R * Math.sin(a) };
};

/**
 * #39 Circuit Cars: each seat sees the circuit in its own frame with its car running clockwise, so
 * the stick points at the centreline a short way ahead of the car; the top seat's frame is turned
 * on the screen, so its heading is negated there.
 */
export const circuitCars: Heading = async (page, seat, step, n) => {
  const car = `[data-testid='cars-me-${seat}']`;
  const x = Number(await attrAt(page, car, "data-x"));
  const y = Number(await attrAt(page, car, "data-y"));
  if (!Number.isFinite(x) || !Number.isFinite(y) || (x === 0 && y === 0)) {
    return wander(seat, step, n);
  }
  const target = centreAt(along(x, y) + LOOK);
  const d = unit({ x, y }, target);
  const s = flip(seat);
  return { dx: d.dx * s, dy: d.dy * s };
};

/**
 * #62 Rag Kick and #66 Flip Wrestle: both seats tap in their own half. Rag Kick taps the upper
 * zone (hop forward) three times for each tap of the lower zone (hop back); Flip Wrestle's whole
 * half is the button.
 */
export const hops =
  (zone: (k: number) => number): Drive =>
  async ({ page, mode, n, cdp }) => {
    const seats = seatsFor(mode);
    const journeys: Journey[] = [];
    for (const seat of seats) {
      const at = await seatPoint(page, seat, [0.35 + 0.1 * (n % 4), zone(n)]);
      journeys.push({ from: at, to: at });
    }
    await together(cdp, journeys, { steps: 1, stepMs: 10, holdMs: 40 });
    await wait(260);
    return seats.length;
  };

/** #106 Pinball Duel: tap the left half, the right half and the centre strip in turn. */
export const pinball = (both: boolean): Drive => {
  const spots = [
    [0.2, 0.8],
    [0.8, 0.8],
    [0.5, 0.8],
  ] as const;
  return async ({ page, mode, n, cdp }) => {
    const seats = seatsFor(mode);
    let fingers = 0;
    for (let k = 0; k < 3; k += 1) {
      const journeys: Journey[] = [];
      for (const [i, seat] of seats.entries()) {
        const pick = both ? [spots[0], spots[1]] : [spots[(n + k + i) % spots.length]];
        for (const spot of pick) {
          const at = await seatPoint(page, seat, spot);
          journeys.push({ from: at, to: at });
        }
      }
      await together(cdp, journeys, { steps: 1, stepMs: 10, holdMs: 110 });
      fingers += journeys.length;
      await wait(120);
    }
    return fingers;
  };
};

/** Seats to swipe or slide on this pass, with the blade's ready flag. */
const bladeReady = async (page: Parameters<Drive>[0]["page"], seat: SeatId): Promise<boolean> =>
  (await attrAt(page, `[data-testid='blade-${seat}']`, "data-ready")) === "true";

/**
 * #113 Blade Toss: a seat with its blade in hand swipes up its half toward the rival (a few
 * degrees off straight, so different targets), a seat without one slides its hand and guard.
 */
export const bladeToss: Drive = async ({ page, mode, n, cdp }) => {
  const seats = seatsFor(mode);
  const fx = [0.2, 0.5, 0.8, 0.35, 0.65][n % 5] as number;
  const lean = [0, 0.08, -0.08][n % 3] as number;
  const journeys: Journey[] = [];
  let swiped = false;
  for (const seat of seats) {
    if (await bladeReady(page, seat)) {
      journeys.push({
        from: await seatPoint(page, seat, [fx, 0.78]),
        to: await seatPoint(page, seat, [fx + lean, 0.3]),
      });
      swiped = true;
    } else {
      journeys.push({
        from: await seatPoint(page, seat, [fx, 0.7]),
        to: await seatPoint(page, seat, [1 - fx, 0.7]),
      });
    }
  }
  await together(
    cdp,
    journeys,
    swiped ? { steps: 6, stepMs: 8, holdMs: 20 } : { steps: 8, stepMs: 50, holdMs: 40 },
  );
  await wait(swiped ? 200 : 60);
  return seats.length;
};

/**
 * #98 Car Clash: with one finger per seat, Drive is a toggle (tap it on once) and Jump is tapped
 * every pass; with four touch points Drive is held while Jump is tapped by a second finger.
 */
export const carClash: Drive = async ({ page, mode, n, cdp }) => {
  const seats = seatsFor(mode);
  let sent = 0;
  const device = createTouchDevice(cdp);
  const drives = new Map<SeatId, number>();
  for (const seat of seats) {
    const drive = await centreOf(page, `[data-testid='cc-drive-${seat}']`);
    if (!drive) continue;
    const held = (await attrAt(page, `[data-testid='cc-drive-${seat}']`, "data-mode")) === "hold";
    const on = (await attrAt(page, `[data-testid='cc-drive-${seat}']`, "data-on")) === "true";
    const id = freshTouchId();
    if (held) {
      await device.down([{ ...drive, id }]);
      drives.set(seat, id);
      sent += 1;
    } else if (!on) {
      await device.down([{ ...drive, id }]);
      await wait(40);
      await device.up([id]);
      sent += 1;
    }
  }
  await wait(200);
  for (const seat of seats) {
    const jump = await centreOf(page, `[data-testid='cc-jump-${seat}']`);
    if (!jump || (n + (seat === "p2" ? 1 : 0)) % 2 === 1) continue;
    const id = freshTouchId();
    await device.down([{ ...jump, id }]);
    await wait(40);
    await device.up([id]);
    sent += 1;
  }
  await wait(500);
  const held = [...drives.values()];
  if (held.length > 0) await device.up(held);
  return sent;
};
