import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { clamp, degToRad } from "../../kits/aim/aim";
import { BOT_CANDIDATES, BOT_ERROR, BOT_THINK_TICKS, PULL_MAX, PULL_MIN } from "./constants";
import { baselineY } from "./layout";
import { mirrorModel, modelFromView, playShot, pocketDistance } from "./model";
import { type Shot, shotPool, straightShots } from "./plan";
import { fractionOf } from "./rules";
import type { CarromAction, CarromState, CarromView, Piece } from "./types";

/** Coarse stepping for the bot's tries: close to the real roll, much cheaper. */
const SIM = { dt: 1 / 20, substeps: 2 } as const;
const SIM_TICKS = 240;
/** Level 1 picks a random one of this many best shots, this often. */
const EASY_TOP = 5;
const EASY_RANDOM_CHANCE = 0.25;
/** Level 3 replays this many leading shots against the rival's best reply. */
const LOOKAHEAD = 5;
const REPLY_SHOTS = 10;
const REPLY_WEIGHT = 0.6;

/** A short straight pull, for a board with nothing to aim at. */
const IDLE_SHOT: Shot = { x: 50, dx: 0, dy: PULL_MIN + 1 };

/** The bot's own frame is always the model's seat 1; its baseline is the bottom one. */
const BASE_Y = baselineY("p1");

/** How good the position is for the bot after a strike, from the rules' own verdict on it. */
export const positionValue = (after: CarromState, level: BotLevel): number => {
  if (after.winner !== null) return after.winner === "p1" ? 1000 : -1000;
  const last = after.last;
  if (last === null) return 0;
  let value = 10 * last.own - 9 * last.rival;
  if (last.foul) value -= 12;
  if (last.queen === "covered") value += 9;
  else if (last.queen === "potted") value += 6;
  else if (last.queen === "returned") value -= 1.5;
  if (last.keeps && last.own > 0) value += 2;
  if (level >= 2) {
    for (const p of after.pieces) {
      if (p.down || p.kind === "queen" || pocketDistance(p) >= 14) continue;
      value += p.owner === "p1" ? 0.4 : level === 3 ? -1.2 : -0.5;
    }
  }
  return value;
};

/** The pieces the bot may aim at: its own pucks, and from level 2 the queen once one of its pucks is down. */
const targetsFor = (model: CarromState, level: BotLevel): Piece[] => {
  const live = model.pieces.filter((p) => !p.down);
  const own = live.filter((p) => p.owner === "p1");
  const ownDown = model.pieces.filter((p) => p.owner === "p1" && p.down).length;
  const queen = live.filter((p) => p.kind === "queen");
  const chosen = level >= 2 && ownDown >= 1 ? [...own, ...queen] : own;
  if (chosen.length > 0) return chosen;
  return queen.length > 0 ? queen : live;
};

/** A seeded partial shuffle: the first `count` of a fresh random order. */
const sample = <T>(items: readonly T[], count: number, rng: Rng): T[] => {
  const pool = [...items];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i += 1) {
    const j = i + Math.floor(rng.next() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j] as T, pool[i] as T];
  }
  return pool.slice(0, n);
};

/** The shots a level plays out: the pool is sorted by geometry, so hard takes the front and easy draws from it. */
export const candidatesFor = (pool: readonly Shot[], level: BotLevel, rng: Rng): Shot[] => {
  const count = BOT_CANDIDATES[level];
  if (level === 3) return pool.slice(0, count);
  if (level === 2) {
    const front = Math.floor(count * 0.7);
    return [...pool.slice(0, front), ...sample(pool.slice(front), count - front, rng)];
  }
  return sample(pool.slice(0, count * 6), count, rng);
};

const trial = (model: CarromState, shot: Shot, rng: Rng, level: BotLevel): number =>
  positionValue(playShot(model, shot.x, shot.dx, shot.dy, rng, SIM, SIM_TICKS), level);

/** The rival's best reply after a strike that ends the bot's turn, by the same measure. */
const replyValue = (after: CarromState, rng: Rng): number => {
  const rival = mirrorModel(after);
  const pool = shotPool(rival.pieces, targetsFor(rival, 3), BASE_Y, true);
  let best = 0;
  for (const shot of pool.slice(0, REPLY_SHOTS)) {
    best = Math.max(best, trial(rival, shot, rng, 3));
  }
  return best;
};

const bell = (rng: Rng): number => (rng.next() + rng.next() + rng.next()) / 1.5 - 1;

/** Blurs a shot by the level's error in direction and power; the pull stays a real one. */
export const blurShot = (shot: Shot, level: BotLevel, rng: Rng): Shot => {
  const error = BOT_ERROR[level];
  const length = Math.hypot(shot.dx, shot.dy);
  const angle = Math.atan2(shot.dy, shot.dx) + bell(rng) * degToRad(error.angleDeg);
  const power = clamp(length / PULL_MAX + bell(rng) * error.power, (PULL_MIN + 1) / PULL_MAX, 1);
  return {
    x: shot.x,
    dx: Math.cos(angle) * power * PULL_MAX,
    dy: Math.sin(angle) * power * PULL_MAX,
  };
};

/**
 * Chooses a strike: builds the shots a cut or bank could make, plays a level's worth of them on a
 * copy of the board with the core's own physics and rules, and keeps the best by value. Level 3
 * also weighs the rival's best reply.
 */
export const chooseShot = (
  view: CarromView,
  rng: Rng,
  level: BotLevel,
  fixedX: number | null,
): Shot => {
  const model = modelFromView(view);
  const targets = targetsFor(model, level);
  let pool = shotPool(model.pieces, targets, BASE_Y, level >= 2, fixedX);
  if (pool.length === 0) pool = straightShots(model.pieces, targets, BASE_Y, fixedX);
  const tries = candidatesFor(pool, level, rng);
  if (tries.length === 0) return IDLE_SHOT;
  const scored = tries
    .map((shot) => ({ shot, value: trial(model, shot, rng, level) }))
    .sort((a, b) => b.value - a.value);
  if (level === 1 && rng.chance(EASY_RANDOM_CHANCE)) {
    return blurShot(rng.pick(scored.slice(0, EASY_TOP)).shot, level, rng);
  }
  if (level === 3) {
    for (const entry of scored.slice(0, LOOKAHEAD)) {
      const after = playShot(
        model,
        entry.shot.x,
        entry.shot.dx,
        entry.shot.dy,
        rng,
        SIM,
        SIM_TICKS,
      );
      if (after.winner === null && after.last?.keeps === false) {
        entry.value -= REPLY_WEIGHT * replyValue(after, rng);
      }
    }
    scored.sort((a, b) => b.value - a.value);
  }
  return blurShot((scored[0] as (typeof scored)[number]).shot, level, rng);
};

interface Plan {
  readonly strikeNo: number;
  readonly shot: Shot;
  slid: boolean;
}

/**
 * Bot class H, a physics planner. It stands on its baseline, pulls back and lets go through the
 * same actions a finger sends (`slide`, `aim`, `release`), after its think time. Make one per seat.
 */
export const createCarromBot = (): Bot<CarromView, CarromAction | null> => {
  let plan: Plan | null = null;
  return {
    pick(view, rng, level) {
      const acting = view.stage === "slide" || view.stage === "aim";
      if (!view.yourTurn || !acting) return null;
      if (view.held !== null) return { type: "release" };
      if (view.stageAge < BOT_THINK_TICKS[level] && view.stage === "slide") return null;
      if (plan === null || plan.strikeNo !== view.strikeNo) {
        const fixed = view.stage === "aim" && view.striker !== null ? view.striker.x : null;
        plan = { strikeNo: view.strikeNo, shot: chooseShot(view, rng, level, fixed), slid: false };
      }
      if (view.stage === "slide" && !plan.slid) {
        plan.slid = true;
        return { type: "slide", x: fractionOf(plan.shot.x) };
      }
      return { type: "aim", dx: plan.shot.dx, dy: plan.shot.dy };
    },
    reset() {
      plan = null;
    },
  };
};

export const carromBot = createCarromBot();
