import type { Rng } from "@web-games/kit";
import type { BotLevel, LevelTable } from "../../bot/types";
import { FISH_R, LANE_W, MAX_REACH } from "./constants";
import { reachBetween, usableSpan } from "./rows";
import type { RowView, Span } from "./types";

export interface PlanLevel {
  /** How many rows ahead the bot can read. */
  readonly readable: number;
  /** Error on the x it aims for, in lane units (uniform plus or minus). */
  readonly noise: number;
  /** Chance of aiming at coral instead of a gap, per row. */
  readonly hit: number;
  /** Safety margin inside a gap, in lane units. */
  readonly margin: number;
  /** 0 aims at the gap's centre, 1 leans toward the next row's gap, 2 also prefers the widest next gap. */
  readonly look: 0 | 1 | 2;
}

export const PLAN_LEVELS: LevelTable<PlanLevel> = {
  1: { readable: 3, noise: 6, hit: 0.12, margin: 0, look: 0 },
  2: { readable: 4, noise: 3, hit: 0.04, margin: 3, look: 1 },
  3: { readable: 5, noise: 1, hit: 0.01, margin: 2, look: 2 },
};

const centre = (span: Span): number => (span.a + span.b) / 2;
const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** Open water a fish fits through, with `margin` to spare. */
const gaps = (row: RowView, margin: number): Span[] =>
  row.free.filter((span) => span.b - span.a >= 2 * FISH_R + 2 * margin);

const nearestCentre = (spans: readonly Span[], x: number): number =>
  centre(
    spans.reduce((best, span) =>
      Math.abs(centre(span) - x) < Math.abs(centre(best) - x) ? span : best,
    ),
  );

/** The open water of `row` that leads to the widest water of `next`, and the x to head for there. */
const widestNext = (span: Span, next: RowView): { width: number; guide: number } => {
  let best = { width: 0, guide: centre(span) };
  for (const t of next.free) {
    if (reachBetween([span], [t]) > MAX_REACH || t.b - t.a <= best.width) continue;
    best = { width: t.b - t.a, guide: centre(t) };
  }
  return best;
};

/**
 * The x the bot aims for at `row`, coming from `anchor` (where the fish will be before the row).
 * Easy aims at the nearest gap's centre; medium leans toward the next row's gap; hard also picks
 * the gap that leads to the widest next one. Each level may aim at coral by mistake.
 */
export const planRow = (
  rows: readonly RowView[],
  index: number,
  anchor: number,
  level: BotLevel,
  rng: Rng,
): number => {
  const row = rows[index] as RowView;
  const setting = PLAN_LEVELS[level];
  if (rng.chance(setting.hit))
    return centre(rng.pick(row.blocks.map((b) => ({ a: b.x0, b: b.x1 }))));
  const open = gaps(row, setting.margin);
  const noise = rng.float(-setting.noise, setting.noise);
  if (setting.look === 0)
    return clamp(nearestCentre(open, anchor) + noise, FISH_R, LANE_W - FISH_R);
  const next = rows[index + 1];
  let chosen = open[0] as Span;
  let guide = anchor;
  let bestValue = Number.NEGATIVE_INFINITY;
  for (const span of open) {
    const use = usableSpan(span, setting.margin);
    const travel = Math.abs(clamp(anchor, use.a, use.b) - anchor);
    const lead = next === undefined ? undefined : widestNext(span, next);
    const value = (setting.look === 2 ? (lead?.width ?? 0) * 0.5 : 0) - travel;
    if (value > bestValue) {
      bestValue = value;
      chosen = span;
      guide = lead?.guide ?? anchor;
    }
  }
  const use = usableSpan(chosen, setting.margin);
  if (next !== undefined && setting.look === 1) {
    guide = nearestCentre(
      gaps(next, 0).length > 0 ? gaps(next, 0) : next.free,
      clamp(anchor, use.a, use.b),
    );
  }
  return clamp(clamp(guide, use.a, use.b) + noise, use.a, use.b);
};
