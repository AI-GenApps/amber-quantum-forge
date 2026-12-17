import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { CENTRE_X, HULL_FRONT, SEA_H } from "./constants";
import { crossingX } from "./flight";
import { shieldY } from "./geometry";
import type { BallView, ShieldAction, ShieldView } from "./types";

export interface ShieldBotLevel {
  /** Units of aiming error either way (8, 3, 1). */
  readonly error: number;
  /** Chance per shot of misjudging it by 14 to 22 units, enough to lose the block. */
  readonly slip: number;
  /** Whether the bot keeps its eyes on the first ball and ignores new ones while its shield is still moving. */
  readonly tunnel: boolean;
  /** Whether the bot reacts to the rival cannon's warning before the ball is fired. */
  readonly readsWarning: boolean;
}

export const SHIELD_BOT_LEVELS: LevelTable<ShieldBotLevel> = {
  1: { error: 8, slip: 0.2, tunnel: true, readsWarning: false },
  2: { error: 3, slip: 0.08, tunnel: false, readsWarning: true },
  3: { error: 1, slip: 0.025, tunnel: false, readsWarning: true },
};

/** Reaction times of 0.35 s, 0.2 s and 0.1 s (the adapter never goes below 8 steps). */
export const SHIELD_REACTION: LevelTable<ReactionLevel> = {
  1: { meanTicks: 21, spreadTicks: 6, lapse: 0.05 },
  2: { meanTicks: 12, spreadTicks: 3, lapse: 0.02 },
  3: { meanTicks: 8, spreadTicks: 2, lapse: 0 },
};

/** What the bot reacts to: the incoming ball nearest its shield, else the rival cannon's warning. */
interface Threat {
  readonly key: string;
  /** Where the shot crosses the bot's shield line, in the bot's own frame. */
  readonly x: number;
}

/** In the bot's own frame its boat is the bottom one, so its shield line is the bottom boat's. */
const MY_LINE = shieldY("p1");

const nearestBall = (view: ShieldView): BallView | null => {
  let best: BallView | null = null;
  for (const ball of view.balls) {
    if (ball.shooter === view.you || ball.y >= MY_LINE) continue;
    if (best === null || ball.y > best.y) best = ball;
  }
  return best;
};

export const threatOf = (view: ShieldView, readsWarning: boolean): Threat | null => {
  const ball = nearestBall(view);
  if (ball !== null) {
    const crossing = crossingX(ball, { x: ball.x + ball.vx, y: ball.y + ball.vy }, MY_LINE);
    return { key: `ball:${ball.id}`, x: crossing ?? ball.targetX };
  }
  const rival = view.you === "p1" ? "p2" : "p1";
  const warning = view.telegraphs[rival];
  if (!readsWarning || warning === null) return null;
  const crossing = crossingX(
    { x: CENTRE_X, y: HULL_FRONT },
    { x: warning.targetX, y: SEA_H - HULL_FRONT },
    MY_LINE,
  );
  return { key: `warn:${warning.targetX.toFixed(3)}`, x: crossing ?? warning.targetX };
};

/**
 * Bot class E: a scripted reactor. Its cue is the nearest ball flying at its boat (and, from
 * medium up, the rival cannon's warning, whose heading is public). After a reaction time it puts
 * the shield on the predicted crossing with a small error, through the same `slide` action under
 * the same speed cap; between shots it drifts back to the middle. It reads only its own view.
 */
export const createShieldBot = (
  levels: LevelTable<ShieldBotLevel> = SHIELD_BOT_LEVELS,
  reactions: LevelTable<ReactionLevel> = SHIELD_REACTION,
): Bot<ShieldView, ShieldAction | null> => {
  const reactor = (level: BotLevel) =>
    createReactorBot<ShieldView, ShieldAction>({
      cue: (view) => threatOf(view, levels[level].readsWarning)?.key ?? null,
      tick: (view) => view.tick,
      respond: (view, rng: Rng) => {
        const threat = threatOf(view, levels[level].readsWarning);
        const { error, slip } = levels[level];
        const miss = rng.chance(slip) ? rng.float(14, 22) * (rng.chance(0.5) ? 1 : -1) : 0;
        return { type: "slide", x: (threat?.x ?? CENTRE_X) + rng.float(-error, error) + miss };
      },
      levels: reactions,
    });
  const byLevel = { 1: reactor(1), 2: reactor(2), 3: reactor(3) } as const;
  let drifted = false;
  return {
    reset() {
      drifted = false;
      for (const bot of Object.values(byLevel)) bot.reset?.();
    },
    pick(view: ShieldView, rng: Rng, level: BotLevel): ShieldAction | null {
      if (view.over) return null;
      const moving = Math.abs(view.shields[view.you] - view.aims[view.you]) > 1;
      if (levels[level].tunnel && moving && threatOf(view, levels[level].readsWarning) !== null) {
        return null;
      }
      const answer = byLevel[level].pick(view, rng, level);
      if (threatOf(view, levels[level].readsWarning) !== null) {
        drifted = false;
        return answer;
      }
      if (!drifted && Math.abs(view.aims[view.you] - CENTRE_X) > 1) {
        drifted = true;
        return { type: "slide", x: CENTRE_X };
      }
      return null;
    },
  };
};
