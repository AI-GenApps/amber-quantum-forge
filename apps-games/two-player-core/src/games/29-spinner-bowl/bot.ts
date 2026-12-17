import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { SPINNER_RADIUS } from "./constants";
import type { SpinnerAction, SpinnerBody, SpinnerView, Vec } from "./types";

/** How one level plays. Times are fixed steps (60 a second). */
export interface Profile {
  /** The bot reacts to what it saw this many steps ago; never below 8. */
  readonly delay: number;
  /** Random wobble added to the stick direction. */
  readonly noise: number;
  /** Stays this far inside the rim (0 means it does not watch the rim). */
  readonly rimMargin: number;
  /** Lets go of the stick this long after a bump. */
  readonly pauseAfterBump: number;
  readonly style: "direct" | "flank" | "charge";
}

export const PROFILES: LevelTable<Profile> = {
  1: { delay: 21, noise: 0.15, rimMargin: 0, pauseAfterBump: 30, style: "direct" },
  2: { delay: 12, noise: 0.07, rimMargin: 15, pauseAfterBump: 0, style: "flank" },
  3: { delay: 8, noise: 0.02, rimMargin: 20, pauseAfterBump: 0, style: "charge" },
};

/** The wobble is redrawn this often, so the stick does not flicker. */
const WOBBLE_EVERY = 10;
/** A new stick is sent only when it differs from the current one by more than this. */
const RESEND = 0.12;
/** How far behind the rival (on the centre side) the flanking bots stage their run. */
const STAGE_GAP = 2 * SPINNER_RADIUS + 2;
const LEAD_SECONDS = 0.15;

const len = (v: Vec): number => Math.hypot(v.x, v.y);
const unit = (v: Vec): Vec => {
  const l = len(v);
  return l < 1e-9 ? { x: 0, y: 0 } : { x: v.x / l, y: v.y / l };
};
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });

/** The stick that heads for `target`, given the wobble. */
const toward = (from: Vec, target: Vec, wobble: Vec): Vec => {
  const dir = unit(sub(target, from));
  return unit({ x: dir.x + wobble.x, y: dir.y + wobble.y });
};

/** Where the bot wants to go: a point (or the rival) for the style, or the centre near the rim. */
export const aimAt = (
  profile: Profile,
  own: SpinnerBody,
  rival: SpinnerBody,
  radius: number,
): Vec => {
  if (profile.rimMargin > 0 && len(own) > radius - profile.rimMargin) return { x: 0, y: 0 };
  if (profile.style === "direct") return rival;
  const lead =
    profile.style === "charge"
      ? { x: rival.x + rival.vx * LEAD_SECONDS, y: rival.y + rival.vy * LEAD_SECONDS }
      : rival;
  const outward = len(lead) < 1e-9 ? { x: 0, y: 1 } : unit(lead);
  const stage = { x: lead.x - outward.x * STAGE_GAP, y: lead.y - outward.y * STAGE_GAP };
  const behind = sub(own, lead);
  const along = -(behind.x * outward.x + behind.y * outward.y);
  const across = Math.abs(behind.x * outward.y - behind.y * outward.x);
  // On the centre side of the rival and lined up: run straight through it toward the rim.
  const lined = along > 0 && across < (profile.style === "charge" ? 6 : 12);
  return lined ? lead : stage;
};

interface Seen {
  readonly tick: number;
  readonly rival: SpinnerBody;
}

/**
 * Bot class E: a scripted steerer with a reaction delay. It sees the rival as it was `delay` steps
 * ago, so a fast move gets a late answer, and sends the same `steer` / `release` a thumb would. It
 * reads only its own view. The memory lives in a closure: give each seat its own instance; the
 * runner calls `reset` at the start of every round.
 */
export const createSpinnerBot = (): Bot<SpinnerView, SpinnerAction | null> => {
  let seen: Seen[] = [];
  let wobble: Vec = { x: 0, y: 0 };
  let wobbleAt = -1;
  let pausedUntil = -1;
  /** The newest sighting at least `delay` steps old; older ones are dropped. */
  const delayed = (now: number, delay: number): SpinnerBody | null => {
    let ready = -1;
    seen.forEach((entry, index) => {
      if (entry.tick <= now - delay) ready = index;
    });
    if (ready < 0) return null;
    seen = seen.slice(ready);
    return seen[0]?.rival ?? null;
  };
  const refreshWobble = (now: number, noise: number, rng: Rng): void => {
    if (now < wobbleAt) return;
    wobbleAt = now + WOBBLE_EVERY;
    wobble = { x: rng.float(-noise, noise), y: rng.float(-noise, noise) };
  };
  return {
    reset() {
      seen = [];
      wobble = { x: 0, y: 0 };
      wobbleAt = -1;
      pausedUntil = -1;
    },
    pick(view, rng, level: BotLevel) {
      if (view.winner !== null) return null;
      const profile = PROFILES[level];
      const now = view.tick;
      seen.push({ tick: now, rival: view.rival });
      if (view.events.includes("bump") && profile.pauseAfterBump > 0) {
        pausedUntil = now + profile.pauseAfterBump;
      }
      const rival = delayed(now, profile.delay);
      if (rival === null) return null;
      refreshWobble(now, profile.noise, rng);
      const holding = len(view.own.stick) > 0;
      if (now < pausedUntil) return holding ? { type: "release", seat: view.you } : null;
      const target = aimAt(profile, view.own, rival, view.radius);
      const stick = toward(view.own, target, wobble);
      const moved = Math.hypot(stick.x - view.own.stick.x, stick.y - view.own.stick.y);
      if (moved <= RESEND) return null;
      return { type: "steer", seat: view.you, x: stick.x, y: stick.y };
    },
  };
};
