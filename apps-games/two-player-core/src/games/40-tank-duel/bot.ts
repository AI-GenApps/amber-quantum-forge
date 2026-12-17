import type { Rng } from "@web-games/kit";
import { createHeuristicBot } from "../../bot/heuristic";
import type { Bot, BotLevel } from "../../bot/types";
import { angleDiff } from "./geometry";
import { DIRECTIONS, type Dir, planAim, scoreMove, TANK_LEVELS, TANK_SCORING } from "./plan";
import type { TankAction, TankSeatView } from "./types";

/** The newest view that is at least `delay` steps old; the oldest one when none is. */
export const delayedView = (
  history: readonly TankSeatView[],
  now: number,
  delay: number,
): TankSeatView => {
  let chosen = history[0] as TankSeatView;
  for (const view of history) if (view.tick <= now - delay) chosen = view;
  return chosen;
};

/** Easy tanks hold fire half of the time: every second reload goes unused. */
const EASY_WINDOW = 96;
const AIM_TOLERANCE = (2 * Math.PI) / 180;

/**
 * Heuristic scorer for Tank Duel (bot class M). It reads only its view, sees the rival and the
 * shells a few steps late (never faster than 8 steps), scores 16 move directions and aims with a
 * level-dependent error, and sends the same `move` and `aim` inputs a thumb makes, one per
 * decision, alternating. The barrel keeps its own turn cap. In the one-stick fallback it only
 * moves. It remembers a short history, so each seat needs its own instance; the runner resets it
 * every round.
 */
export const createTankBot = (): Bot<TankSeatView, TankAction | null> => {
  let history: TankSeatView[] = [];
  let moveSent: Dir | null = null;
  let aimSent: { angle: number; deflection: number } | null = null;
  let aimError = 0;
  let level: BotLevel = 2;
  const chooser = createHeuristicBot<TankSeatView, Dir>(
    {
      candidates: () => DIRECTIONS,
      score: (view, dir) => scoreMove(view, dir, TANK_LEVELS[level]),
    },
    TANK_SCORING,
  );
  return {
    reset() {
      history = [];
      moveSent = null;
      aimSent = null;
    },
    pick(view: TankSeatView, rng: Rng, botLevel: BotLevel): TankAction | null {
      level = botLevel;
      const setting = TANK_LEVELS[level];
      history.push(view);
      history = history.filter((seen) => seen.tick > view.tick - setting.delay - 2);
      if (view.ended || view.own.hp <= 0) return null;
      const phase = view.tick % setting.period;
      if (phase > 1 || (phase === 1 && view.oneStick)) return null;
      // The bot always knows its own tank; only the rival and the shells arrive late.
      const seen = { ...delayedView(history, view.tick, setting.delay), own: view.own };
      if (phase === 0) {
        const dir = chooser.pick(seen, rng, level);
        if (moveSent && Math.hypot(moveSent.x - dir.x, moveSent.y - dir.y) < 0.02) return null;
        moveSent = dir;
        return dir.x === 0 && dir.y === 0
          ? { type: "release", stick: "move" }
          : { type: "move", x: dir.x, y: dir.y };
      }
      aimError = rng.float(-setting.aimError, setting.aimError);
      const fireWindow = level !== 1 || view.tick % EASY_WINDOW < EASY_WINDOW / 2;
      const plan = planAim(seen, setting, aimError, fireWindow);
      const same =
        aimSent !== null &&
        Math.abs(angleDiff(aimSent.angle, plan.angle)) < AIM_TOLERANCE &&
        aimSent.deflection === plan.deflection;
      if (same) return null;
      aimSent = plan;
      return {
        type: "aim",
        x: Math.cos(plan.angle) * plan.deflection,
        y: Math.sin(plan.angle) * plan.deflection,
      };
    },
  };
};
