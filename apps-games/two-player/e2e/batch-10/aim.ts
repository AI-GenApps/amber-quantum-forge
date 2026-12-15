import type { Drive } from "../batch-01/play";
import { seatsFor } from "../batch-04/seat";
import { seatPoint } from "../helpers/index";
import {
  attrAt,
  centreOf,
  centresOf,
  nearestOf,
  type Pt,
  pullAway,
  together,
  wait,
  within,
} from "./kit";

/** Pull lengths (pixels) a pass cycles through: weak, firm and strong (full power is past 80). */
const PULLS = [44, 62, 78, 52, 70] as const;

/** Whether a seat's root says it is playing, on its turn and in the given stage. */
const onTurn = async (
  page: Parameters<Drive>[0]["page"],
  root: string,
  stages: readonly string[],
  turnValue: string,
): Promise<boolean> => {
  const scope = `[data-testid='${root}']`;
  if ((await attrAt(page, scope, "data-phase")) !== "playing") return false;
  if ((await attrAt(page, scope, "data-turn")) !== turnValue) return false;
  return stages.includes(await attrAt(page, scope, "data-stage"));
};

/**
 * #27 Flick Soccer: the seat on turn presses one of its discs (the nearer ones first, then the
 * others), pulls it back away from the ball and lifts. Turns alternate, so only one seat acts.
 */
export const flickSoccer = (): Drive => {
  const flicks = new Map<string, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const root = `fs-${seat}`;
      if (!(await onTurn(page, root, ["aim"], "yours"))) continue;
      const ball = await centreOf(page, within(root, "ball"));
      const discs = await centresOf(page, root, "disc-own-");
      if (!ball || discs.length === 0) continue;
      const k = flicks.get(seat) ?? 0;
      flicks.set(seat, k + 1);
      const ranked = [...discs].sort(
        (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
      );
      const disc = ranked[k % Math.min(3, ranked.length)] as Pt;
      const length = PULLS[k % PULLS.length] as number;
      await together(cdp, [{ from: disc, to: pullAway(disc, ball, length) }], {
        steps: 6,
        stepMs: 25,
        holdMs: 80,
      });
      sent += 1;
      await wait(300);
    }
    return sent;
  };
};

/**
 * #36 Pool 8: with the cue ball in hand any press puts it down; otherwise the seat presses the cue
 * ball, pulls back away from the nearest other ball and lifts.
 */
export const pool8 = (): Drive => {
  const shots = new Map<string, number>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const root = `pool-${seat}`;
      const scope = `[data-testid='${root}']`;
      if ((await attrAt(page, scope, "data-live")) !== "true") continue;
      if ((await attrAt(page, scope, "data-phase")) !== "playing") continue;
      const k = shots.get(seat) ?? 0;
      shots.set(seat, k + 1);
      const stage = await attrAt(page, scope, "data-stage");
      if (stage === "place") {
        const at = await seatPoint(page, seat, [0.3 + 0.1 * (k % 5), 0.72]);
        await together(cdp, [{ from: at, to: { x: at.x + 6, y: at.y } }], { steps: 2 });
        sent += 1;
        await wait(300);
        continue;
      }
      if (stage !== "aim") continue;
      const cue = await centreOf(page, within(root, `pool-ball-${seat}-0`));
      const others = (await centresOf(page, root, `pool-ball-${seat}-`)).filter(
        (b) => b.id !== `pool-ball-${seat}-0`,
      );
      const goal = cue ? nearestOf(others, cue) : null;
      if (!cue || !goal) continue;
      const length = PULLS[k % PULLS.length] as number;
      await together(cdp, [{ from: cue, to: pullAway(cue, goal, length) }], {
        steps: 6,
        stepMs: 25,
        holdMs: 80,
      });
      sent += 1;
      await wait(300);
    }
    return sent;
  };
};

/**
 * #86 Carrom: the seat on turn slides the striker sideways on every other strike, then presses it
 * and pulls straight back (toward its own edge, in its own frame) with a slight slant and lifts.
 */
export const carrom = (): Drive => {
  const strikes = new Map<string, number>();
  const slid = new Set<string>();
  return async ({ page, mode, cdp }) => {
    let sent = 0;
    for (const seat of seatsFor(mode)) {
      const root = `carrom-${seat}`;
      if (!(await onTurn(page, root, ["slide", "aim"], "yours"))) continue;
      const striker = await centreOf(page, within(root, "striker"));
      if (!striker) continue;
      const k = strikes.get(seat) ?? 0;
      const stage = await attrAt(page, `[data-testid='${root}']`, "data-stage");
      // The seat frame's "down" is toward the seat's own edge: down the screen for the bottom seat.
      const down = seat === "p1" ? 1 : -1;
      if (stage === "slide" && k % 2 === 0 && !slid.has(seat)) {
        slid.add(seat);
        const side = (k % 4 === 0 ? 1 : -1) * 42 * down;
        await together(cdp, [{ from: striker, to: { x: striker.x + side, y: striker.y } }], {
          steps: 5,
          stepMs: 30,
          holdMs: 60,
        });
        sent += 1;
        await wait(250);
        continue;
      }
      slid.delete(seat);
      strikes.set(seat, k + 1);
      const slant = ([-9, 0, 9, 4, -4] as const)[k % 5] as number;
      const length = PULLS[k % PULLS.length] as number;
      await together(
        cdp,
        [{ from: striker, to: { x: striker.x + slant * down, y: striker.y + length * down } }],
        { steps: 6, stepMs: 25, holdMs: 80 },
      );
      sent += 1;
      await wait(300);
    }
    return sent;
  };
};
