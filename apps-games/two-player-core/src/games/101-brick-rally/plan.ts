import type { LevelTable } from "../../bot/types";
import {
  CENTER_X,
  MAX_ANGLE,
  PADDLE_HW,
  PADDLE_MAX_X,
  PADDLE_MIN_X,
  PADDLE_SPEED,
  PADDLE_Y,
} from "./constants";
import { type Arrival, arrivalAt } from "./flight";
import type { BallView, RallyView } from "./types";

export interface RallyLevel {
  /** Steps the bot sees the court late; never below the 8-step floor. */
  readonly delay: number;
  /** Position error in units, redrawn every `NOISE_PERIOD` steps. */
  readonly error: number;
  /** Steps between two decisions. */
  readonly period: number;
}

/** 0.35 s, 0.2 s and 0.1 s late; the hard bot is held at the 8-step floor. */
export const RALLY_LEVELS: LevelTable<RallyLevel> = {
  1: { delay: 21, error: 12, period: 6 },
  2: { delay: 12, error: 4, period: 4 },
  3: { delay: 8, error: 1.5, period: 3 },
};

export const NOISE_PERIOD = 20;

export interface Incoming {
  readonly ball: BallView;
  readonly arrival: Arrival;
}

/** What the bot remembers of a ball's flight: valid while its velocity and the bricks stay the same. */
export type FlightMemo = Map<number, { key: string; tick: number; arrival: Arrival | null }>;

const brickKey = (view: RallyView): string => view.bricks.map((brick) => brick.hits).join("");

/** Every live ball with its predicted arrival at the own paddle line, earliest first. */
export const incoming = (view: RallyView, memo: FlightMemo = new Map()): Incoming[] => {
  const list: Incoming[] = [];
  view.balls.forEach((ball, index) => {
    const key = `${ball.live}:${ball.vx.toFixed(3)}:${ball.vy.toFixed(3)}:${brickKey(view)}`;
    const known = memo.get(index);
    let arrival: Arrival | null;
    if (
      known &&
      known.key === key &&
      known.arrival &&
      known.arrival.ticks > view.tick - known.tick
    ) {
      arrival = { ...known.arrival, ticks: known.arrival.ticks - (view.tick - known.tick) };
    } else {
      arrival = arrivalAt(ball, view.bricks);
      memo.set(index, { key, tick: view.tick, arrival });
    }
    if (arrival) list.push({ ball, arrival });
  });
  return list.sort((a, b) => a.arrival.ticks - b.arrival.ticks);
};

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** The ball the bot tracks: the nearest by distance (easy) or the one that arrives first. */
export const chooseBall = (
  view: RallyView,
  list: readonly Incoming[],
  level: 1 | 2 | 3,
): Incoming | null => {
  if (list.length === 0) return null;
  if (level !== 1) return list[0] as Incoming;
  const distance = (entry: Incoming): number =>
    Math.hypot(entry.ball.x - view.own.x, entry.ball.y - PADDLE_Y);
  return list.reduce((best, entry) => (distance(entry) < distance(best) ? entry : best));
};

/** The contact offset (-1 to 1) the bot asks for when the ball lands on its paddle. */
export const contactOffset = (
  view: RallyView,
  chosen: Incoming,
  list: readonly Incoming[],
  level: 1 | 2 | 3,
): number => {
  const x = chosen.arrival.x;
  if (level === 1) return 0;
  if (level === 2) return view.rival.x < x ? 0.5 : -0.5;
  const second = list.find((entry) => entry !== chosen);
  if (second) {
    const gap = second.arrival.ticks - chosen.arrival.ticks;
    const reach = (PADDLE_SPEED * Math.abs(gap)) / 60 + 6;
    if (gap > 0 && gap <= 45 && Math.abs(second.arrival.x - x) > reach) {
      // Land the first ball on the cap nearest the second one, so the paddle is already on its way.
      return -clamp(second.arrival.x - x, -7, 7) / PADDLE_HW;
    }
  }
  const angle = Math.atan2(CENTER_X - x, PADDLE_Y - 80);
  return clamp(angle / MAX_ANGLE, -0.9, 0.9);
};

/** Where the paddle centre should be (own frame), before any error. */
export const targetCentre = (
  view: RallyView,
  level: 1 | 2 | 3,
  memo: FlightMemo = new Map(),
): number => {
  const list = incoming(view, memo);
  const chosen = chooseBall(view, list, level);
  if (!chosen) return CENTER_X;
  const offset = contactOffset(view, chosen, list, level);
  return clamp(chosen.arrival.x - PADDLE_HW * offset, PADDLE_MIN_X, PADDLE_MAX_X);
};
