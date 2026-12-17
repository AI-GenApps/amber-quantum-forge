import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, LevelTable } from "../../bot/types";
import { landingOf, type Point, settle, swipeToLand, throwBag, throwSign } from "./board";
import { BAG_RADIUS, HOLE_RADIUS } from "./constants";
import { grossPoints } from "./rounds";
import type { Bag, BagAction, BagView } from "./types";

/** Landing error per level: depth (along the throw) and side, as a spread in board units. */
export const BAG_ERROR: LevelTable<{ readonly depth: number; readonly side: number }> = {
  1: { depth: 7, side: 4 },
  2: { depth: 3.5, side: 2 },
  3: { depth: 1.5, side: 0.8 },
};

/** Steps the bot waits after its aim starts: 1.2 s, 0.8 s and 0.5 s. */
export const BAG_THINK_TICKS: LevelTable<number> = { 1: 72, 2: 48, 3: 30 };

/** Easy plays one throw in four at random among its 10 best; the others take the best. */
export const BAG_PICK: LevelTable<HeuristicLevel> = {
  1: { noise: 0.1, random: 0.25 },
  2: { noise: 0.02, random: 0 },
  3: { noise: 0, random: 0 },
};

/** Share of push shots the easy bot leaves out of its choice. */
export const EASY_SKIPS_PUSH = 0.5;
export const EASY_SHORTLIST = 10;
const BLOCKER_BONUS = 0.4;
/** A throw's error is bell-shaped with a standard deviation of this many times the "about" figure of the rules. */
export const ERROR_SPREAD = 2;

const bell = (rng: Rng): number =>
  ((rng.next() + rng.next() + rng.next() - 1.5) / 0.5) * ERROR_SPREAD;

/** A grid of plain board spots (a few across, a few deep) that leave a bag lying on the board. */
const boardSpots = (): Point[] => {
  const spots: Point[] = [];
  for (const x of [-9, 0, 9]) for (const y of [-20, -8, 12, 24]) spots.push({ x, y });
  return spots;
};

/** Spots just in front of the hole on the rival's side, where a lying bag crowds a rival throw. */
const blockerSpots = (seat: BagView["you"]): Point[] => {
  const toRival = -throwSign(seat);
  const gap = HOLE_RADIUS + BAG_RADIUS + 1.5;
  return [-6, 0, 6].map((x) => ({ x, y: toRival * gap }));
};

const loose = (bags: readonly Bag[], seat: Seat): Bag[] =>
  bags.filter((bag) => bag.seat !== seat && !bag.hole);

type Seat = BagView["you"];

/** Net points for `seat` among the bags on the board once everything has stopped. */
export const netPoints = (bags: readonly Bag[], seat: Seat): number => {
  const gross = grossPoints(bags);
  return seat === "p1" ? gross.p1 - gross.p2 : gross.p2 - gross.p1;
};

/** Where the bot's own lying bags sit relative to the hole: a bag on the rival's side blocks. */
const blocking = (bags: readonly Bag[], seat: Seat): number =>
  bags.some(
    (bag) =>
      bag.seat === seat &&
      !bag.hole &&
      bag.y * throwSign(seat) < 0 &&
      Math.hypot(bag.x, bag.y) < HOLE_RADIUS + 2 * BAG_RADIUS + 3,
  )
    ? BLOCKER_BONUS
    : 0;

/**
 * Bot class M. It waits its think time, lists candidate throws (the hole, a push at each rival bag
 * on the board, plain board spots and, hard only, blocker spots), plays each one out on a copy of
 * the board with the same physics, and scores it by net points. The chosen throw is then blurred by
 * the level's landing error. It reads only the public view. Make one per seat.
 */
export const createBagBot = (): Bot<BagView, BagAction | null> => {
  let simRng: Rng | null = null;
  let level: 1 | 2 | 3 = 2;

  const outcome = (view: BagView, action: BagAction): Bag[] => {
    const nextId = view.bags.reduce((top, bag) => Math.max(top, bag.id), 0) + 1;
    const thrown = throwBag(view.you, action, nextId);
    const bags = thrown.bag ? [...view.bags, thrown.bag] : [...view.bags];
    return settle(bags, simRng as Rng);
  };

  const value = (view: BagView, action: BagAction): number => {
    const after = outcome(view, action);
    return netPoints(after, view.you) + (level === 3 ? blocking(after, view.you) : 0);
  };

  const targets = (view: BagView, rng: Rng): Point[] => {
    const spots: Point[] = [{ x: 0, y: 0 }, ...boardSpots()];
    const pushes = level === 1 && rng.chance(EASY_SKIPS_PUSH) ? [] : loose(view.bags, view.you);
    spots.push(...pushes.map((bag) => ({ x: bag.x, y: bag.y })));
    if (level === 3) spots.push(...blockerSpots(view.you));
    return spots;
  };

  const chooser = createHeuristicBot<BagView, BagAction>(
    {
      candidates: (view, rng) => {
        simRng = rng;
        const shots = targets(view, rng).map((spot) => swipeToLand(view.you, spot));
        if (level !== 1) return shots;
        const ranked = shots
          .map((shot) => ({ shot, value: value(view, shot) }))
          .sort((a, b) => b.value - a.value);
        return ranked.slice(0, EASY_SHORTLIST).map((entry) => entry.shot);
      },
      score: (view, action) => value(view, action),
    },
    BAG_PICK,
  );

  /** The chosen throw, pushed off its landing point by the level's error. */
  const blur = (view: BagView, action: BagAction, rng: Rng): BagAction => {
    const error = BAG_ERROR[level];
    const point = landingOf(view.you, action);
    return swipeToLand(view.you, {
      x: point.x + bell(rng) * error.side,
      y: point.y + throwSign(view.you) * bell(rng) * error.depth,
    });
  };

  return {
    pick(view, rng, botLevel) {
      level = botLevel;
      if (!view.yourTurn || view.aimAge < BAG_THINK_TICKS[botLevel]) return null;
      return blur(view, chooser.pick(view, rng, botLevel), rng);
    },
  };
};

export const bagBot = createBagBot();
