import type { Drive } from "../batch-01/play";
import { seatsFor, wait } from "../batch-04/seat";
import {
  createTouchDevice,
  freshTouchId,
  type SeatId,
  type SeatSpot,
  seatPoint,
} from "../helpers/index";

/** Where the two pedals are in a seat's own frame: left 40 % brakes, right 40 % is the throttle. */
const PEDAL: Record<"brake" | "throttle", SeatSpot> = { brake: [0.15, 0.8], throttle: [0.85, 0.8] };

interface Bike {
  angle: number;
  phase: string;
}

/**
 * #69 One-Wheel Wonder: one finger on each pedal as needed. While the front wheel is down the throttle is
 * held; once it is up the seat pulses throttle and brake to keep the nose near 45 degrees, reading
 * the angle the page shows and its change since the last look. The second seat of a friend match
 * is clumsy: it holds the throttle too long and loops out.
 */
export const wheelie = (): Drive => {
  const last = new Map<SeatId, { angle: number; at: number }>();
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const device = createTouchDevice(cdp);
    const down = new Map<string, number>();
    let sent = 0;
    const set = async (seat: SeatId, pedal: "brake" | "throttle", want: boolean): Promise<void> => {
      const key = `${seat}-${pedal}`;
      const id = down.get(key);
      if (want && id === undefined) {
        const fresh = freshTouchId();
        down.set(key, fresh);
        await device.down([{ ...(await seatPoint(page, seat, PEDAL[pedal])), id: fresh }]);
        sent += 1;
      } else if (!want && id !== undefined) {
        down.delete(key);
        await device.up([id]);
      }
    };
    const end = Date.now() + 2500;
    while (Date.now() < end) {
      const bikes = await page.evaluate((list) => {
        const found: Record<string, { angle: number; phase: string }> = {};
        for (const seat of list) {
          const bike = document.querySelector(`[data-testid='wheelie-bike-${seat}']`);
          found[seat] = {
            angle: Number(bike?.getAttribute("data-angle") ?? 0),
            phase: bike?.getAttribute("data-phase") ?? "flat",
          };
        }
        return found;
      }, seats);
      for (const seat of seats) {
        const bike: Bike | undefined = bikes[seat];
        if (!bike) continue;
        const now = Date.now();
        const before = last.get(seat);
        const speed = before
          ? ((bike.angle - before.angle) / Math.max(1, now - before.at)) * 1000
          : 0;
        last.set(seat, { angle: bike.angle, at: now });
        if (bike.phase !== "flat" && bike.phase !== "up") {
          await set(seat, "throttle", false);
          await set(seat, "brake", false);
          continue;
        }
        const ahead = bike.angle + speed * 0.22;
        const clumsy = seat === "p2" && mode === "friend";
        const high = clumsy ? 80 : 50;
        const low = clumsy ? 55 : 39;
        const up = bike.phase === "up";
        await set(seat, "throttle", !up || ahead < low);
        await set(seat, "brake", up && ahead > high);
      }
      await wait(30);
    }
    if (device.active().length > 0) await device.release();
    return sent;
  };
};

interface Point {
  x: number;
  y: number;
}

interface YardRead {
  mouse: Point | null;
  heading: number;
  dazed: boolean;
  cheese: Point | null;
}

/**
 * #80 Cheese Dash: one finger per seat. A seat holds while its mouse points at the cheese and lets
 * go to turn clockwise when it does not. The second seat of a friend match holds blindly in bursts.
 */
export const cheeseDash = (): Drive => {
  let rounds = 0;
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const device = createTouchDevice(cdp);
    const held = new Map<SeatId, number>();
    let sent = 0;
    const set = async (seat: SeatId, want: boolean): Promise<void> => {
      const id = held.get(seat);
      if (want && id === undefined) {
        const fresh = freshTouchId();
        held.set(seat, fresh);
        await device.down([{ ...(await seatPoint(page, seat)), id: fresh }]);
        sent += 1;
      } else if (!want && id !== undefined) {
        held.delete(seat);
        await device.up([id]);
      }
    };
    const end = Date.now() + 2500;
    while (Date.now() < end) {
      const reads = await page.evaluate((list) => {
        const found: Record<string, YardRead> = {};
        const at = (el: Element | null | undefined): { x: number; y: number } | null => {
          const m = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/.exec(
            el?.getAttribute("transform") ?? "",
          );
          return m ? { x: Number(m[1]), y: Number(m[2]) } : null;
        };
        for (const seat of list) {
          const root = document.querySelector(`[data-testid='cheese-${seat}']`);
          const mouse = root?.querySelector(`[data-testid='cheese-mouse-${seat}']`);
          found[seat] = {
            mouse: at(mouse),
            heading: Number(mouse?.getAttribute("data-heading") ?? 0),
            dazed: mouse?.getAttribute("data-dazed") === "true",
            cheese: at(root?.querySelector("[data-testid='cheese-wedge']")),
          };
        }
        return found;
      }, seats);
      rounds += 1;
      for (const seat of seats) {
        const read = reads[seat];
        if (!read?.mouse || read.dazed) {
          await set(seat, false);
          continue;
        }
        if (seat === "p2" && mode === "friend") {
          await set(seat, Math.floor(rounds / 12) % 2 === 0);
          continue;
        }
        if (!read.cheese) {
          await set(seat, false);
          continue;
        }
        const want =
          (Math.atan2(read.cheese.y - read.mouse.y, read.cheese.x - read.mouse.x) * 180) / Math.PI;
        const diff = ((((want - read.heading) % 360) + 540) % 360) - 180;
        await set(seat, Math.abs(diff) < (held.has(seat) ? 24 : 12));
      }
      await wait(25);
    }
    if (device.active().length > 0) await device.release();
    return sent;
  };
};
