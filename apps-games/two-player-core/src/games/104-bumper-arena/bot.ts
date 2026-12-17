import type { Rng } from "@web-games/kit";
import { createHeuristicBot } from "../../bot/heuristic";
import type { Bot, BotLevel } from "../../bot/types";
import {
  BUMPER_LEVELS,
  BUMPER_SCORING,
  DIRECTIONS,
  type Dir,
  type Memory,
  scoreDirection,
} from "./plan";
import type { BumperAction, BumperView } from "./types";

/** The newest view that is at least `delay` steps old; the oldest one when none is. */
export const delayedView = (
  history: readonly BumperView[],
  now: number,
  delay: number,
): BumperView => {
  let chosen = history[0] as BumperView;
  for (const view of history) if (view.tick <= now - delay) chosen = view;
  return chosen;
};

/**
 * Heuristic scorer for Bumper Arena (bot class M). It reads only its own view, sees the arena a
 * few steps late (never faster than 8 steps), chooses among 16 stick directions and "let go" and
 * submits `steer` or `release`, the inputs a thumb makes. It remembers a short history, so each
 * seat needs its own instance; the runner resets it every round.
 */
export const createBumperBot = (): Bot<BumperView, BumperAction | null> => {
  let history: BumperView[] = [];
  let sent: Dir | null = null;
  let memory: Memory = { backoff: 0 };
  let current: { view: BumperView; level: BotLevel } | null = null;
  const chooser = createHeuristicBot<BumperView, Dir>(
    {
      candidates: () => DIRECTIONS,
      score: (view, dir) => {
        const level = (current as { level: BotLevel }).level;
        return scoreDirection(view, dir, level, BUMPER_LEVELS[level], memory);
      },
    },
    BUMPER_SCORING,
  );
  return {
    reset() {
      history = [];
      sent = null;
      memory = { backoff: 0 };
    },
    pick(view: BumperView, rng: Rng, level: BotLevel): BumperAction | null {
      const setting = BUMPER_LEVELS[level];
      history.push(view);
      history = history.filter((seen) => seen.tick > view.tick - setting.delay - 2);
      if (view.own.stun > 0) memory = { backoff: 15 };
      else if (memory.backoff > 0) memory = { backoff: memory.backoff - 1 };
      if (view.own.fallen || view.ended || view.tick % setting.period !== 0) return null;
      const seen = delayedView(history, view.tick, setting.delay);
      // The bot always knows its own cart; only the rival and the deck arrive late.
      const aware = { ...seen, own: view.own };
      current = { view: aware, level };
      const dir = chooser.pick(aware, rng, level);
      const x = Math.min(
        1,
        Math.max(-1, dir.x + (dir.x === 0 && dir.y === 0 ? 0 : rng.float(-1, 1) * setting.noise)),
      );
      const y = Math.min(
        1,
        Math.max(-1, dir.y + (dir.x === 0 && dir.y === 0 ? 0 : rng.float(-1, 1) * setting.noise)),
      );
      if (sent && Math.abs(sent.x - x) < 0.02 && Math.abs(sent.y - y) < 0.02) return null;
      sent = { x, y };
      return x === 0 && y === 0 ? { type: "release" } : { type: "steer", x, y };
    },
  };
};
