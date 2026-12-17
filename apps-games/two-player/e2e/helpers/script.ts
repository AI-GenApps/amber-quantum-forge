import type { CDPSession, Page } from "@playwright/test";
import {
  CENTRE,
  createTouchDevice,
  freshTouchId,
  type SeatId,
  type SeatSpot,
  seatPoint,
  type TouchDevice,
} from "./touch";

/** One step of a scripted game: taps, drags and multi-finger touches per seat, in a seat's own frame. */
export type ScriptStep =
  | { kind: "tap"; seat: SeatId; at?: SeatSpot; holdMs?: number }
  | { kind: "taps"; seat: SeatId; count: number; at?: SeatSpot; gapMs?: number }
  | {
      kind: "drag";
      seat: SeatId;
      from: SeatSpot;
      to: SeatSpot;
      /** Moves between the start and the end. Default 8. */
      moves?: number;
      moveMs?: number;
      holdMs?: number;
    }
  /** Several fingers down together (any seats), held, then lifted together. */
  | {
      kind: "multi";
      fingers: readonly { seat: SeatId; at?: SeatSpot }[];
      holdMs?: number;
    }
  | { kind: "click"; testId: string }
  | { kind: "wait"; ms: number };

const pause = (page: Page, ms: number): Promise<void> =>
  ms > 0 ? page.waitForTimeout(ms) : Promise.resolve();

/** Runs a script of seat inputs. Each step finishes with every finger lifted. */
export const runScript = async (
  page: Page,
  steps: readonly ScriptStep[],
  options: { cdp?: CDPSession } = {},
): Promise<void> => {
  const cdp = options.cdp ?? (await page.context().newCDPSession(page));
  const device: TouchDevice = createTouchDevice(cdp);
  for (const step of steps) {
    switch (step.kind) {
      case "tap": {
        const id = freshTouchId();
        await device.down([{ ...(await seatPoint(page, step.seat, step.at ?? CENTRE)), id }]);
        await pause(page, step.holdMs ?? 0);
        await device.up([id]);
        break;
      }
      case "taps": {
        for (let n = 0; n < step.count; n += 1) {
          const id = freshTouchId();
          await device.down([{ ...(await seatPoint(page, step.seat, step.at ?? CENTRE)), id }]);
          await device.up([id]);
          await pause(page, step.gapMs ?? 0);
        }
        break;
      }
      case "drag": {
        const id = freshTouchId();
        const moves = Math.max(1, step.moves ?? 8);
        const from = await seatPoint(page, step.seat, step.from);
        const to = await seatPoint(page, step.seat, step.to);
        await device.down([{ ...from, id }]);
        for (let i = 1; i <= moves; i += 1) {
          const t = i / moves;
          await device.move([
            { id, x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t },
          ]);
          await pause(page, step.moveMs ?? 0);
        }
        await pause(page, step.holdMs ?? 0);
        await device.up([id]);
        break;
      }
      case "multi": {
        const points = [];
        for (const finger of step.fingers) {
          points.push({
            ...(await seatPoint(page, finger.seat, finger.at ?? CENTRE)),
            id: freshTouchId(),
          });
        }
        await device.down(points);
        await pause(page, step.holdMs ?? 0);
        await device.release();
        break;
      }
      case "click":
        await page.getByTestId(step.testId).click();
        break;
      case "wait":
        await pause(page, step.ms);
        break;
    }
  }
};
