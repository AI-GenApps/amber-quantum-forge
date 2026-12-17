import type { Rng } from "@web-games/kit";
import { createReactorBot } from "../../bot/reactor";
import type { Bot, BotLevel } from "../../bot/types";
import { contested, MIDDLE, STAR_REACTION, STAR_STEER, wanted } from "./steer";
import type { Point, StarAction, StarCatcherView } from "./types";

/** How far a new stick may differ from the last one sent before the bot sends it again. */
const RESEND = 0.04;

const ZERO: Point = { x: 0, y: 0 };

const toAction = (stick: Point): StarAction =>
  stick.x === 0 && stick.y === 0 ? { type: "release" } : { type: "steer", x: stick.x, y: -stick.y };

/**
 * Scripted reactor for Star Catcher. The cue is the star appearing; after the level's reaction time
 * the bot heads for it, bending around black holes by its level's margin and turning at its level's
 * rate. Between stars hard waits near the middle. It reads only its view (all of it public) and sends
 * the same `steer` and `release` inputs as a thumb, never faster than the 8-step adapter floor.
 * Each seat needs its own instance; the runner resets it every round.
 */
export const createStarBot = (): Bot<StarCatcherView, StarAction | null> => {
  let engaged = false;
  /** The stick the bot is holding now, eased toward what it wants. */
  let stick: Point = ZERO;
  /** The last stick the core was told about. */
  let sent: Point = ZERO;
  const reactor = createReactorBot<StarCatcherView, boolean>({
    levels: STAR_REACTION,
    cue: (view) => (view.star === null ? null : String(view.star.id)),
    tick: (view) => view.tick,
    respond: () => true,
  });
  /** Eases the stick toward `want` and returns an input when it has moved enough to matter. */
  const drive = (want: Point, turn: number): StarAction | null => {
    stick = { x: stick.x + (want.x - stick.x) * turn, y: stick.y + (want.y - stick.y) * turn };
    const letGo = want.x === 0 && want.y === 0 && Math.hypot(stick.x, stick.y) < 0.05;
    const next = letGo ? ZERO : stick;
    if (letGo) stick = ZERO;
    if (Math.hypot(next.x - sent.x, next.y - sent.y) < RESEND) return null;
    sent = next;
    return toAction(next);
  };
  return {
    reset() {
      reactor.reset?.();
      engaged = false;
      stick = ZERO;
      sent = ZERO;
    },
    pick(view: StarCatcherView, rng: Rng, level: BotLevel): StarAction | null {
      if (view.own.stun > 0) return null;
      const reacted = reactor.pick(view, rng, level) === true;
      const setting = STAR_STEER[level];
      const middle = MIDDLE(view);
      if (view.star === null) {
        engaged = false;
        const wander = level === 3 && Math.hypot(view.own.x - middle.x, view.own.y - middle.y) > 20;
        return drive(wander ? wanted(view, middle, setting, rng) : ZERO, setting.turn);
      }
      engaged = engaged || reacted;
      if (!engaged) return null;
      const target = setting.plans && contested(view, view.star) ? middle : view.star;
      return drive(wanted(view, target, setting, rng), setting.turn);
    },
  };
};
