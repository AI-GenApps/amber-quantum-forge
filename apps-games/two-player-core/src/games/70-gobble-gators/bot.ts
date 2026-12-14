import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { CENTRE_Y, TABLE_HEIGHT, TABLE_WIDTH } from "./config";
import type { BallView, GatorAction, GatorView } from "./types";

export interface GatorBotLevel extends ReactionLevel {
  /** Chance the bot eats a ball of the rival's colour when one is in its half. */
  readonly wrong: number;
}

/** Easy 0.8 s, medium 0.5 s, hard 0.33 s mean reaction, in steps. */
export const GATOR_BOT_LEVELS: LevelTable<GatorBotLevel> = {
  1: { meanTicks: 48, spreadTicks: 15, lapse: 0.08, wrong: 0.12 },
  2: { meanTicks: 30, spreadTicks: 9, lapse: 0.03, wrong: 0.05 },
  3: { meanTicks: 20, spreadTicks: 5, lapse: 0, wrong: 0.01 },
};

/** Balls the bot may go for: in its half, at rest, and not already claimed. */
const reachable = (view: GatorView): readonly BallView[] =>
  view.balls.filter((ball) => ball.inMyHalf && !ball.moving && !ball.claimed);

/** Distance from a ball to the gator's mouth (bottom centre of the bot's own frame). */
const mouthDistance = (ball: BallView): number =>
  Math.hypot(ball.x - TABLE_WIDTH / 2, ball.y - TABLE_HEIGHT);

const nearestMouth = (a: BallView, b: BallView): number =>
  mouthDistance(a) - mouthDistance(b) || a.id - b.id;

/** Closest to the centre line first: a ball there may be hit by the rival once it rolls across. */
const nearestLine = (a: BallView, b: BallView): number =>
  a.y - CENTRE_Y - (b.y - CENTRE_Y) || a.id - b.id;

/** The own-colour ball the bot wants: easy the nearest to its mouth, medium and hard the one by the line. */
export const chooseTarget = (view: GatorView, level: BotLevel): BallView | null => {
  const own = reachable(view).filter((ball) => ball.mine);
  return [...own].sort(level === 1 ? nearestMouth : nearestLine)[0] ?? null;
};

/**
 * Scripted reactor bot (class E). The cue is an own-colour ball at rest in its half; the bot keeps
 * its target until it is gone, waits a reaction time, then taps through the normal
 * `{ type: "tap" }` action. It never taps while its neck is out. Make one per seat.
 */
export const createGatorBot = (
  levels: LevelTable<GatorBotLevel> = GATOR_BOT_LEVELS,
): Bot<GatorView, GatorAction | null> => {
  let current: BotLevel = 2;
  let target: number | null = null;
  const pickTarget = (view: GatorView): number | null => {
    const stillThere = reachable(view).some((ball) => ball.id === target && ball.mine);
    if (!stillThere) target = chooseTarget(view, current)?.id ?? null;
    return target;
  };
  const inner = createReactorBot<GatorView, GatorAction | null>({
    levels,
    cue: (view) => {
      if (view.necks[view.you].phase !== "idle") return null;
      const id = pickTarget(view);
      return id === null ? null : String(id);
    },
    tick: (view) => view.tick,
    respond: (view, rng: Rng) => {
      const id = pickTarget(view);
      if (id === null) return null;
      const rivals = reachable(view).filter((ball) => !ball.mine);
      if (rivals.length > 0 && rng.chance(levels[current].wrong)) {
        return { type: "tap", ball: rng.pick(rivals).id };
      }
      return { type: "tap", ball: id };
    },
  });
  return {
    reset() {
      target = null;
      inner.reset?.();
    },
    pick(view, rng, level) {
      current = level;
      return inner.pick(view, rng, level);
    },
  };
};
