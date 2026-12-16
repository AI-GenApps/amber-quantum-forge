import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import type { SeatId } from "../helpers/index";
import {
  attrAt,
  centreOf,
  flip,
  hold,
  type Pt,
  swipe,
  tap,
  wait,
  zoneBox,
  zoneCentre,
} from "./kit";

/** How often the first seat's hopper is read while it is in the air, and for how long. */
const AIR_POLL_MS = 40;
const AIR_POLLS = 10;

/**
 * #24 Court Hop: a tap anywhere in a half is a jump. Each pass the seats hop a little apart. The
 * first seat's hopper is back on the ground within a fraction of a second, so its height is read
 * while it is still in the air (right after the tap) and every reading goes to `own`.
 */
export const courtHop =
  (own: Set<string>, ownSelector: string): Drive =>
  async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    await wait(550);
    let sent = 0;
    for (const seat of seats) {
      await tap(cdp, await zoneCentre(page, seat));
      sent += 1;
      if (seat === seats[0]) {
        for (let i = 0; i < AIR_POLLS; i += 1) {
          own.add(await attrAt(page, ownSelector, "data-lift"));
          await wait(AIR_POLL_MS);
        }
      } else {
        await wait(120);
      }
    }
    await wait(200);
    return sent;
  };

/** A slow side-to-side sway over the zone: a thumb that does not aim at anything. */
const sway =
  (seat: SeatId, n: number, amplitude: number) =>
  async (page: Parameters<Drive>[0]["page"], step: number): Promise<Pt> => {
    const box = await zoneBox(page, seat);
    const phase = n * 1.3 + step * 0.9 + (seat === "p2" ? 2 : 0);
    return {
      x: box.x + box.width / 2 + Math.sin(phase) * Math.min(amplitude, box.width / 2 - 20),
      y: box.y + box.height / 2,
    };
  };

/**
 * #41 Shield Fleet: the first seat slides its shield to the point where the rival's telegraphed
 * shot will land; the second seat of a friend match only sways, so shots get through and the match
 * can end.
 */
export const shieldFleet: Drive = async ({ page, mode, n, cdp }) => {
  const seats = seatsFor(mode);
  const plans = seats.map((seat) => {
    const swaying = sway(seat, n, 120);
    return {
      seat,
      at: async (step: number): Promise<Pt> => {
        const box = await zoneBox(page, seat);
        const y = box.y + box.height / 2;
        if (seat === "p1" || mode === "bot") {
          const aim = await centreOf(page, `[data-testid='sf-aim-${seat}'] .sf-aim__target`);
          if (aim) return { x: Math.min(box.x + box.width - 10, Math.max(box.x + 10, aim.x)), y };
        }
        return swaying(page, step);
      },
    };
  });
  await hold(cdp, plans, { steps: 5, stepMs: 150 });
  return seats.length;
};

/**
 * #46 Crab Volley: the first seat runs under the ball (the finger goes to where the ball is on the
 * screen, kept inside the seat's half); the second seat of a friend match sways.
 */
export const crabVolley: Drive = async ({ page, mode, n, cdp }) => {
  const seats = seatsFor(mode);
  const plans = seats.map((seat) => {
    const swaying = sway(seat, n, 110);
    return {
      seat,
      at: async (step: number): Promise<Pt> => {
        if (seat === "p2" && mode === "friend") return swaying(page, step);
        const box = await zoneBox(page, seat);
        const ball = await centreOf(page, `[data-testid='cv-ball-${seat}']`);
        const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        const goal = ball ?? centre;
        return {
          x: Math.min(box.x + box.width - 14, Math.max(box.x + 14, goal.x)),
          y: Math.min(box.y + box.height - 14, Math.max(box.y + 14, goal.y)),
        };
      },
    };
  });
  await hold(cdp, plans, { steps: 5, stepMs: 150 });
  return seats.length;
};

/** #54 Fish Dash: both seats sway their fish from side to side; a coral block costs a stun now and then. */
export const fishDash: Drive = async ({ page, mode, n, cdp }) => {
  const seats = seatsFor(mode);
  const plans = seats.map((seat) => {
    const swaying = sway(seat, n, 110);
    return { seat, at: (step: number) => swaying(page, step) };
  });
  await hold(cdp, plans, { steps: 6, stepMs: 130 });
  return seats.length;
};

/** Seat-frame swipe directions as screen offsets (the top seat is turned half a turn). */
const OFFSET = {
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
} as const;

type Dir = keyof typeof OFFSET;

const swipeEach =
  (cycle: readonly Dir[], length: number, gapMs: number): Drive =>
  async ({ page, mode, n, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const dir = cycle[(n + (seat === "p2" ? 3 : 0)) % cycle.length] as Dir;
      const unit = OFFSET[dir];
      const s = flip(seat);
      await swipe(cdp, await zoneCentre(page, seat), {
        dx: unit.dx * s * length,
        dy: unit.dy * s * length,
      });
      sent += 1;
    }
    await wait(gapMs);
    return sent;
  };

/** #65 Cab Dash: weave between the lanes and jump now and then. */
export const cabDash: Drive = swipeEach(
  ["up", "left", "up", "right", "up", "right", "up", "left"],
  70,
  320,
);

/** #88 Spike Grid: hop around the floor in all four directions. */
export const spikeGrid: Drive = swipeEach(
  ["left", "up", "right", "down", "up", "left", "down", "right"],
  60,
  700,
);
