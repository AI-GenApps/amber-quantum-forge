import type { Rng } from "@web-games/kit";
import type { BotLevel } from "../../bot/types";
import { degToRad } from "../../kits/aim";
import {
  HEAD_PIN_Y,
  HOOK_SHIFT,
  PIN_COUNT,
  PLAY_HALF,
  SPEED_MIN,
  SPEED_SPAN,
  SWIPE_SPEED_FULL,
} from "./constants";
import { downPins, PIN_SLOTS, playRoll } from "./lane";
import type { RollAction, RollParams } from "./types";

/** A roll a bot intends: where the ball starts, its heading in degrees, the hook and the ball speed. */
export interface Shot {
  readonly x: number;
  readonly headingDeg: number;
  readonly hook: number;
  /** Ball speed in units per second. */
  readonly speed: number;
}

export interface ScoredShot extends Shot {
  /** Pins this shot knocks down, plus a bonus for clearing the lane. */
  readonly score: number;
  readonly pins: number;
}

/** The finished swipe is this long (points) whatever the heading. */
export const SWIPE_LENGTH = 120;

/** Which shots a level tries. */
export interface ShotSet {
  /** Where on the deck the ball should cross the head pin row, in steps of this many units. */
  readonly aimStep: number;
  readonly headings: readonly number[];
  readonly hooks: readonly number[];
  readonly speeds: readonly number[];
  /** Shots refined around each of this many best. */
  readonly refine: number;
}

/** Easy rolls straight, medium adds hook, hard also tries more angles and speeds and refines the best. */
export const SHOT_SETS: Readonly<Record<BotLevel, ShotSet>> = {
  1: { aimStep: 2, headings: [0], hooks: [0], speeds: [105], refine: 0 },
  2: { aimStep: 2.5, headings: [0], hooks: [-1, 0, 1], speeds: [100, 135], refine: 0 },
  3: { aimStep: 2, headings: [-4, 0, 4], hooks: [-1, 0, 1], speeds: [95, 135], refine: 3 },
};

export const paramsOf = (shot: Shot): RollParams => ({
  x: shot.x,
  heading: degToRad(shot.headingDeg),
  hook: shot.hook,
  speed: shot.speed,
  gutter: false,
});

/** The roll action for a shot: the swipe vector, curvature and speed that decode to it. */
export const actionOf = (shot: Shot): RollAction => {
  const heading = degToRad(shot.headingDeg);
  const points = ((shot.speed - SPEED_MIN) / SPEED_SPAN) * SWIPE_SPEED_FULL;
  return {
    type: "roll",
    x: shot.x,
    dx: SWIPE_LENGTH * Math.sin(heading),
    dy: -SWIPE_LENGTH * Math.cos(heading),
    curve: shot.hook,
    speed: Math.min(SWIPE_SPEED_FULL, Math.max(260, points)),
  };
};

/** The start x that sends a ball with this heading and hook across the head pin row at `aim`. */
export const startFor = (aim: number, headingDeg: number, hook: number): number =>
  aim - Math.tan(degToRad(headingDeg)) * HEAD_PIN_Y - hook * HOOK_SHIFT;

const standingSlots = (standing: readonly boolean[]): { x: number; y: number }[] =>
  PIN_SLOTS.filter((_, index) => standing[index] === true);

/** Shots of a set for a rack: aim points over the standing pins (and a little beyond), within the lane. */
export const shotsFor = (standing: readonly boolean[], set: ShotSet): Shot[] => {
  const slots = standingSlots(standing);
  if (slots.length === 0) return [];
  const lo = Math.min(...slots.map((s) => s.x)) - 4.5;
  const hi = Math.max(...slots.map((s) => s.x)) + 4.5;
  const shots: Shot[] = [];
  for (let aim = Math.ceil(lo / set.aimStep) * set.aimStep; aim <= hi; aim += set.aimStep) {
    for (const headingDeg of set.headings) {
      for (const hook of set.hooks) {
        const x = startFor(aim, headingDeg, hook);
        if (Math.abs(x) > PLAY_HALF) continue;
        for (const speed of set.speeds) shots.push({ x, headingDeg, hook, speed });
      }
    }
  }
  return shots;
};

/** Small changes around a shot, to find a better neighbour. */
export const neighbours = (shot: Shot): Shot[] => {
  const out: Shot[] = [];
  for (const dx of [-0.8, 0, 0.8]) {
    for (const dh of [-1.5, 0, 1.5]) {
      if (dx === 0 && dh === 0) continue;
      const x = shot.x + dx;
      if (Math.abs(x) <= PLAY_HALF) out.push({ ...shot, x, headingDeg: shot.headingDeg + dh });
    }
  }
  return out;
};

/** Plays a shot on a copy of the lane (the physics the real roll uses) and counts the pins. */
export const tryShot = (standing: readonly boolean[], shot: Shot, rng: Rng): ScoredShot => {
  const { sim } = playRoll(standing, paramsOf(shot), rng);
  const pins = downPins(sim).length;
  const left = standing.filter(Boolean).length;
  return { ...shot, pins, score: pins + (pins === left ? 2.5 : 0) };
};

const byScore = (a: ScoredShot, b: ScoredShot): number => b.score - a.score;

const ranked = new Map<string, readonly ScoredShot[]>();

/**
 * The shots of a level for a rack, best first. The lane is deterministic, so a rack's ranking never
 * changes and is remembered: bots meet the same racks again and again.
 */
export const rankShots = (
  standing: readonly boolean[],
  level: BotLevel,
  rng: Rng,
): readonly ScoredShot[] => {
  const key = `${level}:${standing.map((on) => (on ? 1 : 0)).join("")}`;
  const known = ranked.get(key);
  if (known) return known;
  const set = SHOT_SETS[level];
  let tried = shotsFor(standing, set).map((shot) => tryShot(standing, shot, rng));
  tried.sort(byScore);
  for (const best of tried.slice(0, set.refine)) {
    for (const shot of neighbours(best)) tried.push(tryShot(standing, shot, rng));
  }
  tried = tried.sort(byScore);
  ranked.set(key, tried);
  return tried;
};

/** Pins standing in a rack. */
export const countStanding = (standing: readonly boolean[]): number =>
  standing.filter(Boolean).length;

export const RACK_SIZE = PIN_COUNT;
