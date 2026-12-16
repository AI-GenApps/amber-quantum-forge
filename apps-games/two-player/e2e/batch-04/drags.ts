import type { Page } from "@playwright/test";
import type { Drive } from "../batch-01/play";
import {
  createTouchDevice,
  freshTouchId,
  type SeatId,
  type SeatSpot,
  seatPoint,
} from "../helpers/index";
import { readAll, seatsFor, wait } from "./seat";

/**
 * #76 Splat Race: each seat holds one finger as a floating stick and steers the roller around the
 * board: right, up, left and down in turn, a little different for each seat and each pass.
 */
export const splatRace = (): Drive => {
  let passes = 0;
  return async ({ page, mode, cdp }) => {
    const seats = seatsFor(mode);
    const device = createTouchDevice(cdp);
    const ids = new Map<SeatId, number>();
    const start: SeatSpot = [0.5, 0.55];
    const down = [];
    for (const seat of seats) {
      const id = freshTouchId();
      ids.set(seat, id);
      down.push({ ...(await seatPoint(page, seat, start)), id });
    }
    await device.down(down);
    const turn = passes;
    passes += 1;
    for (let leg = 0; leg < 4; leg += 1) {
      for (let step = 1; step <= 6; step += 1) {
        const moves = [];
        for (const [index, seat] of seats.entries()) {
          const angle = ((turn + leg + index * 2) * Math.PI) / 2 + step * 0.05;
          const reach = 0.19 * Math.min(1, step / 2);
          const spot: SeatSpot = [
            start[0] + reach * Math.cos(angle),
            start[1] + reach * 0.9 * Math.sin(angle),
          ];
          moves.push({ ...(await seatPoint(page, seat, spot)), id: ids.get(seat) ?? 0 });
        }
        await device.move(moves);
        await wait(55);
      }
    }
    await device.release();
    return seats.length;
  };
};

interface Spot {
  x: number;
  y: number;
}

const centreOf = async (page: Page, selector: string): Promise<Spot | null> => {
  const found = (await readAll(page, selector))[0];
  return found ? { x: found.x, y: found.y } : null;
};

/** The screen box of a seat's touch zone. */
const zoneOf = async (page: Page, seat: SeatId) => {
  const box = await page.getByTestId(`zone-${seat}`).boundingBox();
  if (!box) throw new Error(`no touch zone for ${seat}`);
  return box;
};

/**
 * #105 Cash Grab: each seat drags the loose piece nearest its safe to the safe. A coin takes one
 * finger, a banknote two; every sixth carry is let go short of the safe so the rival can steal it.
 */
export const cashGrab = (): Drive => {
  let carries = 0;
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const safe = await centreOf(page, `[data-testid='cash-${seat}'] [data-testid='cash-safe']`);
      if (!safe) continue;
      const zone = await zoneOf(page, seat);
      const pieces = (await readAll(page, `[data-testid^='loot-${seat}-']`))
        .filter(
          (p) =>
            p.data.holder === "none" &&
            p.x > zone.x &&
            p.x < zone.x + zone.width &&
            p.y > zone.y &&
            p.y < zone.y + zone.height,
        )
        .sort(
          (a, b) => Math.hypot(a.x - safe.x, a.y - safe.y) - Math.hypot(b.x - safe.x, b.y - safe.y),
        );
      const piece = pieces[0];
      if (!piece) continue;
      carries += 1;
      const fingers = piece.data.kind === "note" ? 2 : 1;
      const goal =
        carries % 6 === 0 ? { x: (piece.x + safe.x) / 2, y: (piece.y + safe.y) / 2 } : safe;
      const device = createTouchDevice(cdp);
      const ids = Array.from({ length: fingers }, () => freshTouchId());
      const offset = (n: number): number => (n - (fingers - 1) / 2) * 12;
      await device.down([{ x: piece.x + offset(0), y: piece.y, id: ids[0] ?? 0 }]);
      await wait(30);
      if (fingers === 2) {
        await device.down([{ x: piece.x + offset(1), y: piece.y, id: ids[1] ?? 0 }]);
        await wait(30);
      }
      for (let step = 1; step <= 8; step += 1) {
        const t = step / 8;
        await device.move(
          ids.map((id, n) => ({
            id,
            x: piece.x + (goal.x - piece.x) * t + offset(n),
            y: piece.y + (goal.y - piece.y) * t,
          })),
        );
        await wait(35);
      }
      await wait(60);
      await device.release();
      sent += 1;
    }
    if (sent === 0) await wait(60);
    return sent;
  };
};
