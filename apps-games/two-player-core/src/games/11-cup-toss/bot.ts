import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { TABLE_WIDTH, THROWER_Y } from "./constants";
import { landingPoint, type Point, swipeToLand } from "./toss";
import type { Cup, CupAction, CupView } from "./types";

/** The "about" aim error per level: sideways and in distance, in table units. */
export const CUP_ERROR: LevelTable<{ readonly side: number; readonly depth: number }> = {
  1: { side: 3.5, depth: 8 },
  2: { side: 1.8, depth: 4 },
  3: { side: 0.8, depth: 2 },
};

/** Steps the bot waits after its aim starts: 1.2 s, 0.8 s and 0.5 s. */
export const CUP_THINK_TICKS: LevelTable<number> = { 1: 72, 2: 48, 3: 30 };

/** Easy picks a random standing cup one throw in four; the others pick the best cup. */
export const CUP_PICK: LevelTable<HeuristicLevel> = {
  1: { noise: 0.3, random: 0.25 },
  2: { noise: 0.05, random: 0 },
  3: { noise: 0, random: 0 },
};

/** Share of the aim error that is a steady lean over a whole turn; the rest is fresh each ball. */
const LEAN_SHARE = 0.7;

/**
 * The level errors are the "about" figures of the rules; a throw's error is bell-shaped with a
 * standard deviation of this many times the figure (the first draw is the lean, the rest fresh).
 */
export const ERROR_SPREAD = 2;

const bell = (rng: Rng): number =>
  ((rng.next() + rng.next() + rng.next() - 1.5) / 0.5) * ERROR_SPREAD;

/** How easy a cup looks: a front cup is nearer, an isolated one has the widest rim margin. */
export const cupAppeal = (cup: Cup, all: readonly Cup[]): number => {
  const others = all.filter((other) => other.id !== cup.id);
  const gap =
    others.length === 0
      ? TABLE_WIDTH
      : Math.min(...others.map((o) => Math.hypot(o.x - cup.x, o.y - cup.y)));
  return (cup.y / THROWER_Y) * 4 + Math.min(gap, 20) * 0.25;
};

/** The cup a swipe is aimed at: the one it would land nearest. */
const cupOf = (view: CupView, action: CupAction): Cup | undefined => {
  const mine = view.cups[view.you];
  const point = landingPoint(action);
  return [...mine].sort(
    (a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y),
  )[0];
};

/**
 * Bot class M. It waits its think time, picks a standing cup (the front or the most isolated one
 * scores best) and swipes at it with the level's aim error. The error has a steady lean over a
 * turn; the hard bot reads where its first ball landed and corrects the second. Make one per seat.
 */
export const createCupBot = (): Bot<CupView, CupAction | null> => {
  let level: BotLevel = 2;
  let lean: Point = { x: 0, y: 0 };
  let aimed: Point | null = null;
  const chooser = createHeuristicBot<CupView, CupAction>(
    {
      candidates: (view) => view.cups[view.you].map((cup) => swipeToLand(cup)),
      score: (view, action) => {
        const cup = cupOf(view, action);
        return cup ? cupAppeal(cup, view.cups[view.you]) : 0;
      },
    },
    CUP_PICK,
  );

  const plan = (view: CupView, rng: Rng): CupAction => {
    const target = landingPoint(chooser.pick(view, rng, level));
    const error = CUP_ERROR[level];
    if (view.ballsLeft === 2 || aimed === null) {
      lean = { x: bell(rng) * error.side * LEAN_SHARE, y: bell(rng) * error.depth * LEAN_SHARE };
    } else if (level === 3 && view.last && view.last.kind !== "lost") {
      // read the mark of the first ball: how far it landed from its aim, and lean the other way
      lean = { x: aimed.x - view.last.x, y: aimed.y - view.last.y };
    }
    const fresh = 1 - LEAN_SHARE;
    aimed = target;
    return swipeToLand({
      x: target.x + lean.x + bell(rng) * error.side * fresh,
      y: target.y + lean.y + bell(rng) * error.depth * fresh,
    });
  };

  return {
    reset() {
      aimed = null;
      lean = { x: 0, y: 0 };
    },
    pick(view, rng, botLevel) {
      level = botLevel;
      if (!view.yourTurn || view.aimAge < CUP_THINK_TICKS[botLevel]) return null;
      return plan(view, rng);
    },
  };
};

export const cupBot = createCupBot();
