import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import { type SeatId, type SeatSpot, seatPoint } from "../helpers/index";
import { bowed, centreOf, finger, line, seatState, wait } from "./kit";

/** Swipes of the throw games: up from the lower part of the seat, at a few sideways slants and speeds. */
const SLANTS = [0, 10, -10, 18, -18, 5] as const;
const STEP_MS = [10, 14, 18, 12, 16, 9] as const;
const BOWS = [0, 8, -8, 14, -14, 0] as const;

const next = (turns: Map<SeatId, number>, seat: SeatId): number => {
  const n = turns.get(seat) ?? 0;
  turns.set(seat, n + 1);
  return n;
};

interface Throw {
  /** Root test id of a seat: `<root>-<seat>`. */
  root: string;
  from: SeatSpot;
  /** Length of the swipe in pixels. */
  length: number;
  /** The stage the seat must be in, when the root reports one. */
  stage?: string;
  bow?: boolean;
}

/** One swipe per pass and seat whose turn it is; the second seat of a friend match swipes short and slow. */
const swipeDriver = (spec: Throw): Drive => {
  const turns = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const state = await seatState(page, `${spec.root}-${seat}`);
      if (state?.phase !== "playing" || state.turn !== "yours") continue;
      if (spec.stage && state.stage !== spec.stage) continue;
      const n = next(turns, seat);
      const loose = seat === "p2" && mode === "friend";
      const length = loose ? spec.length * 0.6 : spec.length;
      const slant = SLANTS[n % SLANTS.length] ?? 0;
      const end = { dx: slant, dy: -length };
      const from = await seatPoint(page, seat, spec.from);
      const bow = spec.bow ? (BOWS[n % BOWS.length] ?? 0) : 0;
      await finger(cdp, seat, {
        from,
        path: bow === 0 ? line(end, 8) : bowed(end, 8, bow),
        moveMs: loose ? 14 : (STEP_MS[n % STEP_MS.length] ?? 12),
      });
      sent += 1;
      await wait(150);
    }
    return sent;
  };
};

/** #11 Cup Toss: a quick swipe up from the lower part of the seat sets the distance. */
export const cupToss = (): Drive =>
  swipeDriver({ root: "cup-seat", from: [0.5, 0.88], length: 170 });

/** #60 Bag Toss: the same swipe, thrown at the shared board. */
export const bagToss = (): Drive =>
  swipeDriver({ root: "bag-seat", from: [0.5, 0.88], length: 170 });

/** #79 Ten Pin Bowling: press where the ball should start and swipe up, with a bow for hook. */
export const bowling = (): Drive =>
  swipeDriver({ root: "bowl", from: [0.5, 0.82], length: 200, stage: "aim", bow: true });

const NUDGES = [
  { dx: 9, dy: -8 },
  { dx: -10, dy: 7 },
  { dx: 7, dy: 11 },
  { dx: -8, dy: -9 },
  { dx: 0, dy: 8 },
  { dx: 12, dy: 0 },
] as const;

/**
 * #23 Dart Board: press, drag a short way (the sight moves from the middle of the board), hold a
 * moment and lift to throw. Nothing is aimed at a number; the sway and the nudge decide the dart.
 */
export const dartBoard = (): Drive => {
  const turns = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const state = await seatState(page, `dartboard-${seat}`);
      if (state?.phase !== "playing" || state.turn !== "yours") continue;
      const n = next(turns, seat);
      const nudge = NUDGES[n % NUDGES.length] ?? { dx: 8, dy: 8 };
      await finger(cdp, seat, {
        from: await seatPoint(page, seat, [0.5, 0.6]),
        path: line(nudge, 5),
        moveMs: 15,
        holdMs: 200,
      });
      sent += 1;
      await wait(150);
    }
    return sent;
  };
};

const HEADINGS = [0, 22, -22, 36, -36, 12] as const;

/**
 * #44 Bamboo Slice: press on the star at its rest circle and swipe up, slanted and bowed a little
 * so the star's flight crosses a different part of the row each time.
 */
export const bambooSlice = (): Drive => {
  const turns = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const root = `bamboo-${seat}`;
      const state = await seatState(page, root);
      if (state?.phase !== "playing" || state.turn !== "yours" || state.stage !== "aim") {
        continue;
      }
      const star = await centreOf(page, `[data-testid='${root}'] [data-testid='star']`);
      if (!star) continue;
      const n = next(turns, seat);
      const loose = seat === "p2" && mode === "friend";
      const end = { dx: HEADINGS[n % HEADINGS.length] ?? 0, dy: loose ? -90 : -150 };
      await finger(cdp, seat, {
        from: { x: star.x, y: star.y },
        path: bowed(end, 8, BOWS[n % BOWS.length] ?? 0),
        moveMs: loose ? 12 : 10,
      });
      sent += 1;
      await wait(150);
    }
    return sent;
  };
};
