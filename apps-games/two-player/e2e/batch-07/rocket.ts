import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import { tapSpots } from "../batch-06/kit";
import { wait } from "./kit";

/** A rocket needs 0.8 s to reload; a pass waits a little longer so most taps fire. */
const PASS_GAP_MS = [950, 1100, 900, 1300] as const;

/**
 * #49 Rocket Barrage: a tap anywhere in a seat's half fires. Both seats act at the same moment, so
 * the seats tap in one touch event (two thumbs). The taps are blind: they do not wait for the
 * sweep to line up, so hits come by chance, rockets bounce off the side walls and cancel each
 * other, and the match runs to a result.
 */
export const rocketBarrage =
  (): Drive =>
  async ({ page, mode, n, cdp }) => {
    const phase = await page.getByTestId("match").getAttribute("data-phase");
    if (phase !== "playing") return 0;
    const seats = seatsFor(mode);
    await tapSpots(
      page,
      cdp,
      seats.map((seat) => ({ seat })),
    );
    await wait(PASS_GAP_MS[n % PASS_GAP_MS.length] ?? 1000);
    return seats.length;
  };
