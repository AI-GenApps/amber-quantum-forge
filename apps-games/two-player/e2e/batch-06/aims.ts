import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import { runScript, type SeatId, type SeatSpot } from "../helpers/index";
import { wait, zoneSize } from "./kit";

type Zone = "L" | "C" | "R";

/** Swipe ends in the seat's own frame: up and left, up, up and right. */
const SWIPE_TO: Record<Zone, SeatSpot> = { L: [0.2, 0.4], C: [0.5, 0.3], R: [0.8, 0.4] };
const SWIPE_FROM: SeatSpot = [0.5, 0.85];
const KICKS: readonly Zone[] = ["L", "C", "R", "R", "L", "C"];

/**
 * #38 Spot Kicks: each seat swipes once per kick while the pick is open. The first seat varies its
 * corner (it kicks and dives in turn); the second seat of a friend match always picks the middle.
 */
export const spotKicks = (): Drive => {
  const picks = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const state = await page.evaluate((id) => {
        const el = document.querySelector(`[data-testid='spot-${id}']`);
        return { phase: el?.getAttribute("data-phase"), locked: el?.getAttribute("data-locked") };
      }, seat);
      if (state.phase !== "commit" || state.locked !== "none") continue;
      const count = picks.get(seat) ?? 0;
      picks.set(seat, count + 1);
      const zone: Zone =
        seat === "p2" && mode === "friend" ? "C" : (KICKS[count % KICKS.length] ?? "C");
      await runScript(
        page,
        [{ kind: "drag", seat, from: SWIPE_FROM, to: SWIPE_TO[zone], moves: 6, moveMs: 12 }],
        { cdp },
      );
      sent += 1;
    }
    return sent;
  };
};

/** Pull lengths in arena units: all land near the rival's base (range about 90 x power squared). */
const PULLS = [37.7, 35.5, 39, 36.5, 38.2, 34.8] as const;
const MAX_ARENA_SCALE_H = 96;
const ARENA_W = 100;
/** The pull is drawn back and down at 45 degrees from a start in the lower right of the seat. */
const PULL_START: SeatSpot = [0.85, 0.42];

/**
 * #3 Snow Fight: on its turn a seat drags back and down from its thrower, a pull that sends the
 * ball about as far as the rival stands, and lifts to throw. Nothing is aimed in between turns.
 */
export const snowFight = (): Drive => {
  const throws = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const state = await page.evaluate((id) => {
        const el = document.querySelector(`[data-testid='snow-${id}']`);
        return { stage: el?.getAttribute("data-stage"), mine: el?.getAttribute("data-your-turn") };
      }, seat);
      if (state.stage !== "aim" || state.mine !== "true") continue;
      const { w, h } = await zoneSize(page, seat);
      const scale = Math.min(w / ARENA_W, h / MAX_ARENA_SCALE_H);
      const count = throws.get(seat) ?? 0;
      throws.set(seat, count + 1);
      const length = (PULLS[count % PULLS.length] ?? 37) * scale * Math.SQRT1_2;
      const to: SeatSpot = [PULL_START[0] - length / w, PULL_START[1] + length / h];
      await runScript(
        page,
        [{ kind: "drag", seat, from: PULL_START, to, moves: 8, moveMs: 15, holdMs: 120 }],
        { cdp },
      );
      sent += 1;
      await wait(100);
    }
    return sent;
  };
};

/** Small offsets of the finger from where it lands, in fractions of the seat: the sight follows at half. */
const NUDGES: readonly SeatSpot[] = [
  [0.54, 0.46],
  [0.46, 0.53],
  [0.52, 0.55],
  [0.47, 0.47],
  [0.55, 0.5],
  [0.5, 0.44],
];

/**
 * #18 Bullseye Bow: on its turn a seat presses, drags a short way (the sight moves from the middle
 * of the face), waits a moment and lifts to shoot. The sway and the wind decide the ring.
 */
export const bullseyeBow = (): Drive => {
  const shots = new Map<SeatId, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const turn = await page.evaluate(
        (id) => document.querySelector(`[data-testid='bullseye-${id}']`)?.getAttribute("data-turn"),
        seat,
      );
      if (turn !== "yours") continue;
      const count = shots.get(seat) ?? 0;
      shots.set(seat, count + 1);
      const to = NUDGES[count % NUDGES.length] ?? NUDGES[0] ?? [0.5, 0.5];
      await runScript(
        page,
        [{ kind: "drag", seat, from: [0.5, 0.5], to, moves: 6, moveMs: 15, holdMs: 350 }],
        { cdp },
      );
      sent += 1;
      await wait(250);
    }
    return sent;
  };
};
