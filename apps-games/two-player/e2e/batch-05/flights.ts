import type { Drive } from "../batch-01/play";
import { seatsFor, tapSeat, wait } from "../batch-04/seat";
import type { SeatId } from "../helpers/index";

/** A pass of a continuous driver lasts this long before the play loop looks at the match again. */
const PASS_MS = 2200;

interface SkyRead {
  y: number;
  ceiling: number;
  floor: number;
  alive: boolean;
}

/** The sky is 320 pt tall in the core (SKY_HEIGHT). */
const SKY = 320;

/**
 * #82 Spike Flap: keep the bird in the middle of the free band between the spike strips. The second
 * seat of a friend match flaps on a fixed beat that ignores the spikes, so a bird goes out and the
 * round ends.
 */
export const spikeFlap = (): Drive => {
  let beat = 0;
  const flapped = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    let sent = 0;
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      const reads = await page.evaluate((list) => {
        const found: Record<string, SkyRead> = {};
        for (const seat of list) {
          const bird = document.querySelector(`[data-testid='spike-bird-${seat}']`);
          const depth = (id: string): number =>
            Number(
              document.querySelector(`[data-testid='${id}']`)?.getAttribute("data-depth") ?? 26,
            );
          found[seat] = {
            y: Number(bird?.getAttribute("data-y") ?? 0),
            ceiling: depth(`spike-ceiling-${seat}`),
            floor: depth(`spike-floor-${seat}`),
            alive: bird?.getAttribute("data-alive") === "true",
          };
        }
        return found;
      }, seats);
      beat += 1;
      for (const seat of seats) {
        const read = reads[seat];
        if (!read?.alive) continue;
        const now = Date.now();
        if (now - (flapped.get(seat) ?? 0) < 160) continue;
        const blind = seat === "p2" && mode === "friend";
        const aim = blind ? SKY * 0.5 : (read.ceiling + (SKY - read.floor)) / 2;
        const trigger = blind ? (beat % 30 === 0 ? -999 : 999) : aim + 26;
        if (read.y > trigger) {
          await tapSeat(page, cdp, seat, undefined, 20);
          flapped.set(seat, now);
          sent += 1;
        }
      }
      await wait(20);
    }
    return sent;
  };
};

interface CourtRead {
  ball: { x: number; y: number };
  ring: { x: number; y: number; active: boolean } | null;
}

/**
 * #87 Hoop Flap: climb above the hoop, hover there until the ball is over its opening, then let it
 * drop through. The second seat of a friend match flaps at a steady beat and scores only by luck.
 */
export const hoopFlap = (): Drive => {
  let beat = 0;
  const flapped = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    let sent = 0;
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      const reads = await page.evaluate((list) => {
        const found: Record<string, CourtRead> = {};
        for (const seat of list) {
          const ball = document.querySelector(`[data-testid='hoop-ball-${seat}']`);
          const ring = document.querySelector(`[data-testid='hoop-ring-${seat}']`);
          found[seat] = {
            ball: {
              x: Number(ball?.getAttribute("data-x") ?? 0),
              y: Number(ball?.getAttribute("data-y") ?? 0),
            },
            ring: ring
              ? {
                  x: Number(ring.getAttribute("data-x")),
                  y: Number(ring.getAttribute("data-y")),
                  active: ring.getAttribute("data-active") === "true",
                }
              : null,
          };
        }
        return found;
      }, seats);
      beat += 1;
      for (const seat of seats) {
        const read = reads[seat];
        if (!read) continue;
        const now = Date.now();
        if (now - (flapped.get(seat) ?? 0) < 120) continue;
        let flap: boolean;
        if (seat === "p2" && mode === "friend") flap = beat % 9 === 0;
        else if (!read.ring?.active) flap = read.ball.y > 200;
        else {
          const off = Math.abs(read.ball.x - read.ring.x);
          const level = read.ring.y;
          // Below the ring, or hovering above it while the ball is still off to the side.
          flap = read.ball.y > level + 14 || (off > 30 && read.ball.y > level - 50);
        }
        if (flap) {
          await tapSeat(page, cdp, seat, undefined, 20);
          flapped.set(seat, now);
          sent += 1;
        }
      }
      await wait(20);
    }
    return sent;
  };
};

interface RoadRead {
  lane: number;
  moving: boolean;
  crashed: boolean;
  /** Blocked-lane masks of the rows ahead, nearest first, with how far down the stage each is. */
  rows: { mask: number; y: number }[];
}

/** Lane that is free in the nearest row, as close as possible to the car; null when the road is clear. */
const freeLane = (read: RoadRead): number | null => {
  const row = read.rows.find((r) => r.y > 150);
  if (!row || row.mask === 0) return null;
  const free = [0, 1, 2].filter((lane) => (row.mask & (1 << lane)) === 0);
  free.sort((a, b) => Math.abs(a - read.lane) - Math.abs(b - read.lane));
  return free[0] ?? null;
};

/**
 * #91 Lane Swerve: steer toward the nearest free lane of the next row. The second seat of a friend
 * match changes lane on a fixed beat without looking, so its car crashes and the round ends.
 */
export const roadDodge = (): Drive => {
  let beat = 0;
  const steered = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    let sent = 0;
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      const reads = await page.evaluate((list) => {
        const found: Record<string, RoadRead> = {};
        for (const seat of list) {
          const root = document.querySelector(`[data-testid='road-${seat}']`);
          const rows: { mask: number; y: number }[] = [];
          for (const row of root?.querySelectorAll("[data-testid='road-row']") ?? []) {
            const m = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/.exec(
              row.getAttribute("transform") ?? "",
            );
            rows.push({ mask: Number(row.getAttribute("data-mask")), y: m ? Number(m[2]) : 0 });
          }
          rows.sort((a, b) => b.y - a.y);
          found[seat] = {
            lane: Number(root?.getAttribute("data-lane") ?? 1),
            moving: root?.getAttribute("data-moving") === "true",
            crashed: root?.getAttribute("data-crashed") === "true",
            rows,
          };
        }
        return found;
      }, seats);
      beat += 1;
      for (const seat of seats) {
        const read = reads[seat];
        if (!read || read.crashed || read.moving) continue;
        const now = Date.now();
        if (now - (steered.get(seat) ?? 0) < 150) continue;
        let want: number | null;
        if (seat === "p2" && mode === "friend")
          want = beat % 16 === 0 ? (read.lane === 0 ? 1 : 0) : null;
        else want = freeLane(read);
        if (want === null || want === read.lane) continue;
        await tapSeat(page, cdp, seat, [want < read.lane ? 0.25 : 0.75, 0.5], 20);
        steered.set(seat, now);
        sent += 1;
      }
      await wait(20);
    }
    return sent;
  };
};
