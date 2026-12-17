import type { Page } from "@playwright/test";
import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import type { SeatId } from "../helpers/index";
import { along, attrAt, centreOf, hold, nearestCentre, type Pt, unit, zoneCentre } from "./kit";

/** A thumb drag this long (pixels) is a full push on every stick in the batch (the full radius is 36). */
const REACH = 28;
const STEPS = 6;
const STEP_MS = 130;

/** Screen-space heading of a seat's thumb for one step of a pass. */
type Heading = (
  page: Page,
  seat: SeatId,
  step: number,
  n: number,
) => Promise<{ dx: number; dy: number }>;

/** Walks a circle so the runner never stands still; the two seats turn opposite ways. */
const circle = (seat: SeatId, step: number, n: number): { dx: number; dy: number } => {
  const angle = step * 0.95 + n * 1.7 + (seat === "p2" ? Math.PI : 0);
  return { dx: Math.cos(angle), dy: Math.sin(angle) };
};

/**
 * A virtual-stick game: each seat's thumb lands in the middle of its half, then tilts toward what
 * the heading says for 6 steps and lifts. Both thumbs are down in one touch event.
 */
export const stickGame =
  (heading: Heading): Drive =>
  async ({ page, mode, n, cdp }) => {
    const seats = seatsFor(mode);
    const plans = await Promise.all(
      seats.map(async (seat) => {
        const start = await zoneCentre(page, seat);
        return {
          seat,
          at: async (step: number): Promise<Pt> => {
            if (step === 0) return start;
            const dir = await heading(page, seat, step, n);
            return along(start, dir.dx, dir.dy, REACH);
          },
        };
      }),
    );
    await hold(cdp, plans, { steps: STEPS, stepMs: STEP_MS });
    return seats.length;
  };

/** Toward the nearest thing that matches `target`, or in a circle when there is none. */
export const seek =
  (own: (seat: SeatId) => string, target: (seat: SeatId) => string): Heading =>
  async (page, seat, step, n) => {
    const me = await centreOf(page, own(seat));
    const goal = me ? await nearestCentre(page, target(seat), me) : null;
    return me && goal ? unit(me, goal) : circle(seat, step, n);
  };

/** Plain circles: for games where the point is to keep moving. */
export const wander: Heading = async (_page, seat, step, n) => circle(seat, step, n);

/** Per page and seat: where the runner was on the last step and how many slide steps are left. */
const crownMemory = new WeakMap<Page, Map<SeatId, { at: Pt; slide: number }>>();

/** A runner that moved less than this (screen pixels) between two steps is pressed into something. */
const STUCK_PX = 2;
/** Steps spent sliding sideways once stuck, so a random obstacle on the straight line is rounded. */
const ESCAPE_STEPS = 3;

/**
 * Crown Chase: seek the crown while it is on the ground or on the rival; with the crown, run away
 * from the rival (the reverse of the direction to the rival). A runner that stops moving (a rolled
 * obstacle sits on the straight line) slides sideways for a few steps, then tries the line again.
 */
export const crownHeading: Heading = async (page, seat, step, n) => {
  const me = await centreOf(page, `[data-testid='crown-runner-me-${seat}']`);
  const rival = await centreOf(page, `[data-testid='crown-runner-rival-${seat}']`);
  const piece = await centreOf(page, `[data-testid='crown-piece-${seat}']`);
  const holder = await attrAt(page, `[data-testid='crown-${seat}']`, "data-holder");
  if (!me || !rival) return circle(seat, step, n);
  const seats = crownMemory.get(page) ?? new Map();
  crownMemory.set(page, seats);
  const last = seats.get(seat);
  let slide = last?.slide ?? 0;
  if (slide === 0 && last && Math.hypot(me.x - last.at.x, me.y - last.at.y) < STUCK_PX) {
    slide = ESCAPE_STEPS;
  }
  seats.set(seat, { at: me, slide: Math.max(0, slide - 1) });
  const goal = holder === "you" ? null : holder === "rival" || !piece ? rival : piece;
  const line = goal ? unit(me, goal) : unit(rival, me);
  if (line.dx === 0 && line.dy === 0) return circle(seat, step, n);
  if (slide > 0) {
    // Perpendicular to the goal; the side flips with the pass so a wall on one side is not a trap.
    const side = (n + slide) % 2 === 0 ? 1 : -1;
    return { dx: -line.dy * side, dy: line.dx * side };
  }
  return line;
};
