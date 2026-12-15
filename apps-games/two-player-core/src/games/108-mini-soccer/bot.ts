import type { Rng } from "@web-games/kit";
import { createHeuristicBot } from "../../bot/heuristic";
import type { Bot, BotLevel } from "../../bot/types";
import { DIRECTIONS, type Dir, levelOf, SOCCER_SCORING, scoreDirection } from "./plan";
import type { SoccerAction, SoccerView } from "./types";

/** The newest view that is at least `delay` steps old; the oldest one when none is. */
export const delayedView = (
  history: readonly SoccerView[],
  now: number,
  delay: number,
): SoccerView => {
  let chosen = history[0] as SoccerView;
  for (const view of history) if (view.tick <= now - delay) chosen = view;
  return chosen;
};

/** A ball that has not moved for this many steps is a stand-off: just go and play it. */
const STUCK_TICKS = 40;

const clamp1 = (value: number): number => Math.min(1, Math.max(-1, value));

/**
 * Heuristic scorer for Mini Soccer (bot class M). It reads only its own view, sees the ball and the
 * rival a few steps late, scores sixteen stick directions and "let go" a few times a second and
 * submits `steer` or `release`, the inputs a thumb makes, under the same speed caps. It keeps a
 * short history, so each seat needs its own instance; the runner resets it every round.
 */
export const createSoccerBot = (): Bot<SoccerView, SoccerAction | null> => {
  let history: SoccerView[] = [];
  let sent: Dir | null = null;
  let current: BotLevel = 2;
  let still = 0;
  let lastBall = { x: 0, y: 0 };
  const chooser = createHeuristicBot<SoccerView, Dir>(
    {
      candidates: () => DIRECTIONS,
      score: (view, dir) =>
        scoreDirection(
          view,
          dir,
          levelOf(current),
          still > STUCK_TICKS ? still - STUCK_TICKS : null,
        ),
    },
    SOCCER_SCORING,
  );
  return {
    reset() {
      history = [];
      sent = null;
      still = 0;
    },
    pick(view: SoccerView, rng: Rng, level: BotLevel): SoccerAction | null {
      const setting = levelOf(level);
      still = Math.hypot(view.ball.x - lastBall.x, view.ball.y - lastBall.y) < 0.5 ? still + 1 : 0;
      lastBall = { x: view.ball.x, y: view.ball.y };
      history.push(view);
      history = history.filter((seen) => seen.tick > view.tick - setting.lag - 2);
      if (view.ended || view.paused || view.tick % setting.period !== 0) return null;
      const seen = delayedView(history, view.tick, setting.lag);
      // The bot always knows where it stands; only the ball and the rival arrive late.
      const aware: SoccerView = { ...seen, own: view.own };
      current = level;
      const dir = chooser.pick(aware, rng, level);
      const moving = dir.x !== 0 || dir.y !== 0;
      const x = clamp1(dir.x + (moving ? rng.float(-1, 1) * setting.noise : 0));
      const y = clamp1(dir.y + (moving ? rng.float(-1, 1) * setting.noise : 0));
      if (sent && Math.abs(sent.x - x) < 0.02 && Math.abs(sent.y - y) < 0.02) return null;
      sent = { x, y };
      // The stick's y points toward the rival goal, which is up the bot's own screen.
      return moving
        ? { type: "steer", seat: view.you, x, y: 0 - y }
        : { type: "release", seat: view.you };
    },
  };
};
