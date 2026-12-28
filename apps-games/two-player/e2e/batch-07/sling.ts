import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import type { SeatId } from "../helpers/index";
import { finger, fitOf, line, seatState, wait } from "./kit";

/** The rink picture is 168 by 178 units; the barrier gap is in the middle of the rink (x 50, y 85). */
const GAP = { x: 50, y: 80 } as const;
const PULLS = [30, 26, 34, 28, 32] as const;

interface PuckReading {
  x: number;
  y: number;
  ux: number;
  uy: number;
}

/**
 * #68 Glacier Flick: the seat to move presses one of its pucks that is still on its own side, pulls
 * back away from the barrier gap (the band stretches) and lifts to flick it at the gap. The second
 * seat of a friend match pulls a short way, so its pucks stall on its own side.
 */
export const slingPuck = (): Drive => {
  const turns = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const root = `sling-${seat}`;
      const state = await seatState(page, root);
      if (state?.phase !== "playing" || state.turn !== "yours" || state.stage !== "aim") {
        continue;
      }
      const pucks = await page.evaluate((sel) => {
        const out: PuckReading[] = [];
        for (const el of document.querySelectorAll(
          `${sel} [data-own='true'][data-across='false']`,
        )) {
          const r = el.getBoundingClientRect();
          out.push({
            x: r.x + r.width / 2,
            y: r.y + r.height / 2,
            ux: Number(el.getAttribute("data-x")),
            uy: Number(el.getAttribute("data-y")),
          });
        }
        return out;
      }, `[data-testid='${root}']`);
      if (pucks.length === 0) continue;
      const n = turns.get(seat) ?? 0;
      turns.set(seat, n + 1);
      const puck = pucks[n % pucks.length];
      if (!puck) continue;
      const scale = await fitOf(page, `[data-testid='${root}'] svg`, 168, 178);
      const loose = seat === "p2" && mode === "friend";
      const toward = { x: GAP.x - puck.ux, y: GAP.y - puck.uy };
      const length = Math.hypot(toward.x, toward.y) || 1;
      // The puck flies opposite to the pull, so the finger goes away from the gap.
      const pull = (loose ? 10 : (PULLS[n % PULLS.length] ?? 30)) * scale;
      await finger(cdp, seat, {
        from: { x: puck.x, y: puck.y },
        path: line({ dx: (-toward.x / length) * pull, dy: (-toward.y / length) * pull }, 6),
        moveMs: 15,
        holdMs: 100,
      });
      sent += 1;
      await wait(150);
    }
    return sent;
  };
};
