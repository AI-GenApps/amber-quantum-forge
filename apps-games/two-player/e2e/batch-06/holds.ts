import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import {
  createTouchDevice,
  freshTouchId,
  type SeatId,
  type SeatSpot,
  seatPoint,
} from "../helpers/index";
import { PASS_MS, wait } from "./kit";

const LAP = 1400;
const BENDS = [
  { start: 400, end: 700 },
  { start: 1100, end: 1400 },
] as const;
const SAFE = 170;
const BRAKING = 200;

interface CarRead {
  s: number;
  speed: number;
}

/** Where the car is in its lap and how far it is from the next bend. */
const bendOf = (s: number): { inside: boolean; distance: number } => {
  const p = s - Math.floor(s / LAP) * LAP;
  for (const bend of BENDS) {
    if (p >= bend.start && p < bend.end) return { inside: true, distance: bend.end - p };
    if (p < bend.start) return { inside: false, distance: bend.start - p };
  }
  return { inside: false, distance: LAP - p + BENDS[0].start };
};

/**
 * #17 Track Racers: hold the throttle, lift early enough to be at the safe speed when a bend
 * starts (the braking distance is read off the speed the page shows) and stay under it inside.
 * The second seat of a friend match holds flat out and spins out in the bends.
 */
export const trackRacers =
  (): Drive =>
  async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const device = createTouchDevice(cdp);
    const down = new Map<SeatId, number>();
    let sent = 0;
    const set = async (seat: SeatId, want: boolean): Promise<void> => {
      const id = down.get(seat);
      if (want && id === undefined) {
        const fresh = freshTouchId();
        down.set(seat, fresh);
        await device.down([{ ...(await seatPoint(page, seat)), id: fresh }]);
        sent += 1;
      } else if (!want && id !== undefined) {
        down.delete(seat);
        await device.up([id]);
      }
    };
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      const reads = await page.evaluate((list) => {
        const found: Record<string, { s: number; speed: number }> = {};
        for (const seat of list) {
          const car = document.querySelector(`[data-testid='car-${seat}-${seat}']`);
          found[seat] = {
            s: Number(car?.getAttribute("data-s") ?? 0),
            speed: Number(car?.getAttribute("data-speed") ?? 0),
          };
        }
        return found;
      }, seats);
      for (const seat of seats) {
        const car: CarRead | undefined = reads[seat];
        if (!car) continue;
        if (seat === "p2" && mode === "friend") {
          await set(seat, true);
          continue;
        }
        const ahead = bendOf(car.s);
        const braking = (car.speed ** 2 - (SAFE - 5) ** 2) / (2 * BRAKING) + 25;
        const holding = down.has(seat);
        let want: boolean;
        if (ahead.inside) want = holding ? car.speed < SAFE - 4 : car.speed < SAFE - 12;
        else want = !(car.speed > SAFE - 5 && ahead.distance <= braking);
        await set(seat, want);
      }
      await wait(20);
    }
    if (device.active().length > 0) await device.release();
    return sent;
  };

interface Soldier {
  dist: number;
  type: string;
}

/** Walking speeds in lane points a second (the core's table), to lead the soldier over the flight. */
const WALK: Record<string, number> = { grunt: 38, runner: 64, heavy: 28 };
const FLIGHT_S = 0.45;
const CHARGE_S = 1.2;
const FIRST_RANGE = 60;
const RANGE_SPAN = 300;

/**
 * The charge that lands the ball on the nearest soldier that can still be reached: the soldier keeps
 * walking while the cannon charges and the ball flies, so the hold time is found by a few rounds of
 * "where will it be when I let go".
 */
const aimAt = (soldiers: readonly Soldier[]): { power: number } | null => {
  for (const soldier of [...soldiers].sort((a, b) => a.dist - b.dist)) {
    const walk = WALK[soldier.type] ?? 38;
    let power = 0.5;
    for (let round = 0; round < 4; round += 1) {
      const target = soldier.dist - walk * (power * CHARGE_S + FLIGHT_S);
      power = Math.min(1, Math.max(0.1, (target - FIRST_RANGE) / RANGE_SPAN));
    }
    const lands = FIRST_RANGE + RANGE_SPAN * power;
    const where = soldier.dist - walk * (power * CHARGE_S + FLIGHT_S);
    if (Math.abs(lands - where) <= 30) return { power };
  }
  return null;
};

/**
 * #78 Castle Smash: hold for as long as the nearest soldier needs the ball to land on it (range 60
 * to 360 over a 1.2 s charge, led by the walk during the 0.45 s flight), then lift. The second seat
 * of a friend match always holds for the same half second and lets most soldiers through.
 */
export const castleSmash = (): Drive => {
  const releaseAt = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const device = createTouchDevice(cdp);
    const down = new Map<SeatId, number>();
    let sent = 0;
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      const reads = await page.evaluate((list) => {
        const found: Record<string, { held: boolean; reload: number; soldiers: Soldier[] }> = {};
        for (const seat of list) {
          const root = document.querySelector(`[data-testid='castle-${seat}']`);
          const soldiers: Soldier[] = [];
          for (const el of root?.querySelectorAll("[data-testid^='soldier-']") ?? []) {
            soldiers.push({
              dist: Number(el.getAttribute("data-dist")),
              type: el.getAttribute("data-type") ?? "grunt",
            });
          }
          found[seat] = {
            held: root?.getAttribute("data-held") === "true",
            reload: Number(root?.getAttribute("data-reload") ?? 0),
            soldiers,
          };
        }
        return found;
      }, seats);
      const now = Date.now();
      for (const seat of seats) {
        const read = reads[seat];
        const id = down.get(seat);
        if (id !== undefined) {
          if (now >= (releaseAt.get(seat) ?? 0)) {
            down.delete(seat);
            await device.up([id]);
          }
          continue;
        }
        if (!read || read.reload > 0 || read.held) continue;
        const loose = seat === "p2" && mode === "friend";
        const plan = loose ? { power: 0.5 } : aimAt(read.soldiers);
        if (!plan) continue;
        const power = plan.power;
        const fresh = freshTouchId();
        down.set(seat, fresh);
        releaseAt.set(seat, now + power * CHARGE_S * 1000);
        await device.down([{ ...(await seatPoint(page, seat)), id: fresh }]);
        sent += 1;
      }
      await wait(15);
    }
    if (device.active().length > 0) await device.release();
    down.clear();
    return sent;
  };
};

/** The lane is 390 points wide, so a lane x is the same fraction of a 390 pt wide seat. */
const LANE_W = 390;
const DRAW_MS = 340;
const ARROW_LEAD_S = 0.5;

/**
 * #50 Bow Rush: press where the slow bottom disc will be when the arrow arrives (its drift read
 * from two looks), hold past the 0.30 s draw, lift. The second seat of a friend match aims at the
 * fast top disc where it is now, so it hits rarely.
 */
export const bowRush =
  (): Drive =>
  async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const device = createTouchDevice(cdp);
    let sent = 0;
    const lookAt = (): Promise<Record<string, number | null>> =>
      page.evaluate((list) => {
        const found: Record<string, number | null> = {};
        for (const seat of list) {
          const disc = document.querySelector(`[data-testid='disc-${seat}-0']`);
          found[seat] = disc ? Number(disc.getAttribute("data-x")) : null;
        }
        return found;
      }, seats);
    const end = Date.now() + PASS_MS;
    while (Date.now() < end) {
      const before = await lookAt();
      const t0 = Date.now();
      await wait(60);
      const after = await lookAt();
      const dt = (Date.now() - t0) / 1000;
      const points = [];
      const ids = [];
      for (const seat of seats) {
        const a = before[seat];
        const b = after[seat];
        if (a == null || b == null) continue;
        const loose = seat === "p2" && mode === "friend";
        const velocity = (b - a) / dt;
        const x = loose ? b + 90 : b + velocity * ARROW_LEAD_S;
        const at: SeatSpot = [Math.min(0.95, Math.max(0.05, x / LANE_W)), 0.6];
        const id = freshTouchId();
        ids.push(id);
        points.push({ ...(await seatPoint(page, seat, at)), id });
      }
      if (points.length === 0) {
        await wait(150);
        continue;
      }
      await device.down(points);
      sent += points.length;
      await wait(DRAW_MS);
      await device.up(ids);
      await wait(260);
    }
    return sent;
  };
