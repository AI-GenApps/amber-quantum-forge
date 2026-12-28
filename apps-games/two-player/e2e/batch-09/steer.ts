import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import {
  attrAt,
  centreOf,
  flip,
  hold,
  nearestCentre,
  type Pt,
  tap,
  unit,
  zoneCentre,
} from "../batch-08/kit";
import { stickGame } from "../batch-08/sticks";
import type { SeatId } from "../helpers/index";

/** What a stick game asks for each step: a screen-space heading for one seat. */
export type Heading = Parameters<typeof stickGame>[0];

type Dir = { dx: number; dy: number };

/** Walks a circle so a stick never stands still; the two seats turn opposite ways. */
const wander = (seat: SeatId, step: number, n: number): Dir => {
  const angle = step * 0.95 + n * 1.7 + (seat === "p2" ? Math.PI : 0);
  return { dx: Math.cos(angle), dy: Math.sin(angle) };
};

/** The heading from `me` to `goal`, or a circle when either is missing or they coincide. */
const toward = (me: Pt | null, goal: Pt | null, fallback: Dir): Dir => {
  if (!me || !goal) return fallback;
  const line = unit(me, goal);
  return line.dx === 0 && line.dy === 0 ? fallback : line;
};

/** #104 Bumper Arena, #40 Tank Duel (one stick): drive at the rival's cart or tank. */
export const ram =
  (own: (seat: SeatId) => string, rival: (seat: SeatId) => string): Heading =>
  async (page, seat, step, n) =>
    toward(
      await centreOf(page, own(seat)),
      await centreOf(page, rival(seat)),
      wander(seat, step, n),
    );

/**
 * #48 Cop and Robber: the cop runs at the robber; the robber runs to the nearest coin and away from
 * the cop when it comes within 90 px.
 */
export const chase: Heading = async (page, seat, step, n) => {
  const room = `[data-testid='cr-${seat}']`;
  const role = await attrAt(page, room, "data-role");
  const robber = await centreOf(page, `[data-testid='cr-robber-${seat}']`);
  const cop = await centreOf(page, `[data-testid='cr-cop-${seat}']`);
  const fallback = wander(seat, step, n);
  if (role === "cop") return toward(cop, robber, fallback);
  if (!robber) return fallback;
  if (cop && Math.hypot(cop.x - robber.x, cop.y - robber.y) < 90) {
    const away = unit(cop, robber);
    return away.dx === 0 && away.dy === 0 ? fallback : away;
  }
  const coin = await nearestCentre(
    page,
    `[data-testid^='cr-coin-'][data-testid$='-${seat}']`,
    robber,
  );
  return toward(robber, coin, fallback);
};

/**
 * Pushes a ball along the screen's y axis: get behind it first (on the far side from where it
 * should go), then run straight at it. `towardOwn` true pushes toward the seat's own end of its
 * frame (Beetle Ball: the ball goes into your own base), false toward the rival's end (Otter Splash).
 */
export const push =
  (own: (seat: SeatId) => string, ball: (seat: SeatId) => string, towardOwn: boolean): Heading =>
  async (page, seat, step, n) => {
    const me = await centreOf(page, own(seat));
    const at = await centreOf(page, ball(seat));
    const fallback = wander(seat, step, n);
    if (!me || !at) return fallback;
    // Screen direction of the push: the seat's own end is down in its frame (flipped for seat 2).
    const way = (towardOwn ? 1 : -1) * flip(seat);
    const behind: Pt = { x: at.x, y: at.y - way * 18 };
    const isBehind = (me.y - at.y) * way < 0 && Math.abs(me.x - at.x) < 16;
    return toward(me, isBehind ? at : behind, fallback);
  };

/** #111 Otter Splash: a lone short tap is a splash dash, so tap on every third pass, then swim. */
export const withDash =
  (swim: Drive): Drive =>
  async (ctx) => {
    if (ctx.n % 3 === 1) {
      for (const seat of seatsFor(ctx.mode)) await tap(ctx.cdp, await zoneCentre(ctx.page, seat));
    }
    return swim(ctx);
  };

export const stick = (heading: Heading): Drive => stickGame(heading);

/** The screen-space finger reach of one full push (the stick radius is 36). */
const REACH = 28;

/**
 * #40 Tank Duel with two sticks (the device reports 4 touch points or more): a left thumb drives
 * in circles, a right thumb pushes toward the rival tank and the turret fires by itself.
 */
export const tankTwoSticks =
  (rival: (seat: SeatId) => string, own: (seat: SeatId) => string): Drive =>
  async ({ page, mode, n, cdp }) => {
    const seats = seatsFor(mode);
    const plans = [];
    for (const seat of seats) {
      const box = await page.getByTestId(`zone-${seat}`).boundingBox();
      if (!box) throw new Error(`no touch zone for ${seat}`);
      const y = box.y + box.height / 2;
      const left: Pt = { x: box.x + box.width * 0.25, y };
      const right: Pt = { x: box.x + box.width * 0.75, y };
      const angle = (step: number) => step * 0.95 + n * 1.7 + (seat === "p2" ? Math.PI : 0);
      plans.push({
        seat,
        at: async (step: number): Promise<Pt> =>
          step === 0
            ? left
            : {
                x: left.x + Math.cos(angle(step)) * REACH,
                y: left.y + Math.sin(angle(step)) * REACH,
              },
      });
      plans.push({
        seat,
        at: async (step: number): Promise<Pt> => {
          if (step === 0) return right;
          const dir = toward(await centreOf(page, own(seat)), await centreOf(page, rival(seat)), {
            dx: 0,
            dy: seat === "p1" ? -1 : 1,
          });
          return { x: right.x + dir.dx * REACH, y: right.y + dir.dy * REACH };
        },
      });
    }
    await hold(cdp, plans, { steps: 6, stepMs: 130 });
    return seats.length * 2;
  };
