import type { Rng } from "@web-games/kit";
import { createHeuristicBot } from "../../bot/heuristic";
import type { Bot, BotLevel } from "../../bot/types";
import { advanceBall } from "./ball";
import {
  type Approach,
  arrivalOf,
  candidatePlans,
  PINBALL_LEVELS,
  PLAN_SCORING,
  type Plan,
  RAISE_TICKS,
  rollout,
  sideOf,
  ZONE_Y,
} from "./plan";
import type { Ball, FlipSide, PinballAction, PinballView } from "./types";

/** The newest ball reading that is at least `delay` steps old; the oldest one when none is. */
export const delayedBall = (
  history: readonly { tick: number; ball: Ball }[],
  now: number,
  delay: number,
): { tick: number; ball: Ball } => {
  let chosen = history[0] as { tick: number; ball: Ball };
  for (const reading of history) if (reading.tick <= now - delay) chosen = reading;
  return chosen;
};

/** A ball still around this many steps after its planned arrival is planned for again. */
const OVERDUE_TICKS = 10;
/** A change of this much in the ball's velocity (a post or a flipper kicked it) means a new flight. */
const DEFLECTION = 12;
/** A ball that will not reach the flippers is looked at again after this many steps. */
const LOOK_AGAIN_TICKS = 8;

interface Pending {
  readonly side: FlipSide;
  readonly pressAt: number;
  readonly hold: number;
}

const flip = (view: PinballView, side: FlipSide, down: boolean): PinballAction => ({
  type: "flip",
  seat: view.you,
  side,
  down,
});

/**
 * Heuristic planner for Pinball Duel (bot class M). It sees the ball a few steps late, flies it
 * forward along the core's own flight function (walls and posts) to the flipper row, tries a
 * few flip timings and hold lengths on the core's own rules and plays the best. It acts only
 * through `flip`, a finger down or up, and a finger never stays down past the hold limit. It keeps
 * a short history, so each seat needs its own instance; the runner resets it every round.
 */
export const createPinballBot = (): Bot<PinballView, PinballAction | null> => {
  let history: { tick: number; ball: Ball }[] = [];
  let pending: Pending | null = null;
  let active: { side: FlipSide; releaseAt: number } | null = null;
  let looked: { vx: number; vy: number; expires: number } | null = null;
  const chooser = createHeuristicBot<{ approach: Approach; level: BotLevel; rng: Rng }, Plan>(
    {
      candidates: ({ approach, level }) => candidatePlans(approach, PINBALL_LEVELS[level]),
      score: ({ approach, level, rng }, plan) =>
        rollout(approach, plan, PINBALL_LEVELS[level], rng.fork("rollout")),
    },
    PLAN_SCORING,
  );

  const plan = (view: PinballView, rng: Rng, level: BotLevel): void => {
    const setting = PINBALL_LEVELS[level];
    const seen = delayedBall(history, view.tick, setting.delay).ball;
    if (seen.vy <= 0 && seen.y < ZONE_Y - 30) {
      looked = null;
      return;
    }
    // The same flight as when it was last planned for, and not yet overdue: nothing new to decide.
    // The easy bot does not notice a deflection; it plans once per approach.
    if (
      looked !== null &&
      view.tick < looked.expires &&
      (setting.horizon === 0 || Math.hypot(seen.vx - looked.vx, seen.vy - looked.vy) < DEFLECTION)
    ) {
      return;
    }
    let ball = seen;
    for (let i = view.tick - delayedBall(history, view.tick, setting.delay).tick; i > 0; i -= 1) {
      ball = advanceBall(ball).ball;
    }
    const arrival = ball.vy <= 0 ? null : arrivalOf(ball);
    looked = {
      vx: seen.vx,
      vy: seen.vy,
      expires: view.tick + (arrival === null ? LOOK_AGAIN_TICKS : arrival.ticks + OVERDUE_TICKS),
    };
    if (arrival === null || rng.chance(setting.lapse)) return;
    const approach: Approach = {
      view,
      ball,
      arrival: arrival.ticks,
      side: sideOf(arrival.ball.x),
    };
    const chosen =
      setting.horizon === 0
        ? { side: approach.side, flipIn: Math.max(0, arrival.ticks - RAISE_TICKS), hold: 6 }
        : chooser.pick({ approach, level, rng }, rng, level);
    const jitter = Math.round(rng.float(-1, 1) * setting.error);
    pending = {
      side: chosen.side,
      pressAt: view.tick + Math.max(0, chosen.flipIn + jitter),
      hold: Math.max(1, chosen.hold),
    };
  };

  return {
    reset() {
      history = [];
      pending = null;
      active = null;
      looked = null;
    },
    pick(view: PinballView, rng: Rng, level: BotLevel): PinballAction | null {
      const setting = PINBALL_LEVELS[level];
      history.push({ tick: view.tick, ball: view.ball });
      history = history.filter((reading) => reading.tick > view.tick - setting.delay - 2);
      if (view.ended) return null;
      if (active !== null && view.tick >= active.releaseAt) {
        const side = active.side;
        active = null;
        return flip(view, side, false);
      }
      if (pending !== null && view.tick >= pending.pressAt && active === null) {
        const { side, hold } = pending;
        pending = null;
        active = { side, releaseAt: view.tick + hold };
        return flip(view, side, true);
      }
      if (pending === null && active === null && !view.waiting) plan(view, rng, level);
      return null;
    },
  };
};
