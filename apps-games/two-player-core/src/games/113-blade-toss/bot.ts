import type { Rng } from "@web-games/kit";
import { createHeuristicBot } from "../../bot/heuristic";
import type { Bot, BotLevel } from "../../bot/types";
import { clamp, degToRad } from "../../kits/aim/aim";
import {
  BOT_NOISE,
  BOT_PATIENCE,
  BOT_TUNING,
  HAND_MAX,
  HAND_MIN,
  THROW_MIN_SWIPE,
} from "./constants";
import type { BladeAction, BladeTossView, BladeView } from "./types";

type Pick = BladeAction | null;

/** A rival blade as the bot saw it, and when. */
interface Seen {
  readonly tick: number;
  readonly blade: BladeView;
}

/** What a bot step reads: the view, the rival's blade as the bot saw it `lag` steps ago, and its choices so far. */
interface Sense {
  readonly view: BladeTossView;
  readonly late: Seen | null;
  readonly level: BotLevel;
  /** True when the bot decided to defend the throw now incoming. */
  readonly defend: boolean;
  /** True once the bot has waited out its patience for a safe moment. */
  readonly patient: boolean;
}

/** Steps a thrown blade needs to cross from one guard line to the other at full speed. */
const CROSSING = 50;
const SWIPE = 900;
/** A fake costs about this many steps of hand travel, so it needs that much more time. */
const FAKE_SLACK = 12;
const KEEP = 40;

const toFraction = (x: number): number => clamp((x - HAND_MIN) / (HAND_MAX - HAND_MIN), 0, 1);

/** Where the rival's blade will cross the bot's guard line, as an x in the bot's frame, or null if it is not coming. */
export const incomingX = (view: BladeTossView, blade: BladeView): number | null => {
  if (blade.mode !== "flight" || blade.vy <= 0) return null;
  const line = view.me.hand.y - 14;
  if (blade.tip.y > line) return null;
  return blade.tip.x + blade.vx * ((line - blade.tip.y) / blade.vy);
};

/** Whether a throw now would land while the rival has no guard up, as far as the bot can tell. */
const guardless = (late: Seen | null, tick: number, level: BotLevel, slack = 0): boolean => {
  if (late === null) return false;
  const blade = late.blade;
  if (blade.mode === "flight") return level < 3;
  if (blade.mode === "hand" || level < 3) return false;
  return blade.timer - (tick - late.tick) >= CROSSING + slack;
};

const aimAt = (
  view: BladeTossView,
  tx: number,
  ty: number,
  errorDeg: number,
  rng: Rng,
): BladeAction => {
  const angle =
    Math.atan2(tx - view.me.hand.x, view.me.hand.y - ty) + rng.float(-1, 1) * degToRad(errorDeg);
  return {
    type: "throw",
    dx: Math.sin(angle),
    dy: -Math.cos(angle),
    speed: Math.max(SWIPE, THROW_MIN_SWIPE),
  };
};

const moveTo = (x: number): BladeAction => ({ type: "move", x: toFraction(x) });

/** The target farther from the rival's guard, which a late guard reaches less easily. */
const farTarget = (view: BladeTossView): number => {
  const guardX = view.rival.guard === null ? 50 : (view.rival.guard.x1 + view.rival.guard.x2) / 2;
  const [a, b] = view.rival.targets;
  return Math.abs((a?.x ?? 0) - guardX) >= Math.abs((b?.x ?? 0) - guardX) ? 0 : 1;
};

/** What the bot may do this step, tagged so the scorer knows what each action is for. */
interface Choice {
  readonly kind: "idle" | "defend" | "throw" | "fake";
  readonly action: Pick;
}

const IDLE: Choice = { kind: "idle", action: null };

const candidates = (sense: Sense, rng: Rng): Choice[] => {
  const { view, level } = sense;
  const out: Choice[] = [IDLE];
  const hit = sense.late === null ? null : incomingX(view, sense.late.blade);
  if (hit !== null && sense.defend && view.me.guard !== null) {
    out.push({ kind: "defend", action: moveTo(hit) });
  }
  if (!view.ready) return out;
  const targets = view.rival.targets;
  const pick = level === 1 ? rng.int(2) : farTarget(view);
  const target = targets[pick];
  if (target === undefined) return out;
  out.push({
    kind: "throw",
    action: aimAt(view, target.x, target.y, BOT_TUNING[level].errorDeg, rng),
  });
  if (level === 3) {
    out.push({ kind: "fake", action: moveTo(target.x < 50 ? HAND_MAX : HAND_MIN) });
  }
  return out;
};

const score = (sense: Sense, choice: Choice): number => {
  const { view, level } = sense;
  switch (choice.kind) {
    case "idle":
      return 0.5;
    case "defend":
      return 10;
    case "fake": {
      // only worth it while the rival's blade will be away long enough, and the hand is not yet away
      const target = view.rival.targets[farTarget(view)];
      const away = Math.abs(view.me.hand.x - (target?.x ?? 50));
      return away < 40 && guardless(sense.late, view.tick, level, FAKE_SLACK) ? 8 : -1;
    }
    case "throw":
      if (level === 1) return 1;
      return guardless(sense.late, view.tick, level) || sense.patient ? 6 : -1;
  }
};

const wantedX = (action: BladeAction): number =>
  action.type === "move" ? HAND_MIN + action.x * (HAND_MAX - HAND_MIN) : HAND_MIN;

/**
 * Bot class M. It reads the rival's blade `lag` steps late, extrapolates a blade in flight to its
 * guard line and moves the hand to meet it (as often as the level defends), and throws at a rival
 * target by the level's rule: easy at once, medium once the rival's blade is away, hard also
 * aiming only at the better target and faking with the hand first. It acts only through `move`
 * and `throw`; the core caps the hand at 140 units per second. Make one per seat.
 */
export const createBladeBot = (): Bot<BladeTossView, Pick> => {
  let seen: Seen[] = [];
  let lastTick = 0;
  let decidedFor = -1;
  let defend = false;
  let readySince: number | null = null;
  let patience = BOT_PATIENCE;
  const scorer = createHeuristicBot<Sense, Choice>({ candidates, score }, BOT_NOISE);
  const reset = (): void => {
    seen = [];
    lastTick = 0;
    decidedFor = -1;
    defend = false;
    readySince = null;
  };
  return {
    reset,
    pick(view, rng, level) {
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      if (view.winner !== null || view.draw) return null;
      const tune = BOT_TUNING[level];
      seen = [...seen.slice(-KEEP), { tick: view.tick, blade: view.rival.blade }];
      const due = view.tick - tune.lag;
      const late = [...seen].reverse().find((s) => s.tick <= due) ?? null;
      const rivalThrows = Object.entries(view.throws).find(([seat]) => seat !== view.you)?.[1] ?? 0;
      if (rivalThrows !== decidedFor) {
        decidedFor = rivalThrows;
        defend = rng.chance(tune.parry);
      }
      if (!view.ready) readySince = null;
      else if (readySince === null) {
        readySince = view.tick;
        patience = BOT_PATIENCE + rng.int(BOT_PATIENCE);
      }
      const patient = readySince !== null && view.tick - readySince >= patience;
      const { action } = scorer.pick({ view, late, level, defend, patient }, rng, level);
      if (action?.type === "move" && Math.abs(toFraction(wantedX(action)) - view.me.want) < 0.01) {
        return null;
      }
      return action;
    },
  };
};

export const bladeBot = createBladeBot();
